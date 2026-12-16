(() => {
  'use strict';
  const items = window.MAXIMS || [];
  const audioRevisionsPromise = fetch('./audio/manifest.json', { cache: 'no-cache' })
    .then(response => response.ok ? response.json() : null)
    .then(manifest => Object.fromEntries((manifest?.assets || []).map(asset => [Number(asset.id), asset.revision])))
    .catch(() => ({}));
  const audioIdOf = item => Number(item.audioId ?? item.id);
  const sourceOrderOf = item => item.sourceImage == null || item.sourceImage === '' || !Number.isFinite(Number(item.sourceImage)) ? Number.POSITIVE_INFINITY : Number(item.sourceImage);
  const sourceImages = items.map(sourceOrderOf).filter(Number.isFinite);
  const maxSourceImage = sourceImages.length ? Math.max(...sourceImages) : 0;
  const orderedItems = [...items].sort((a, b) => Number(a.id) - Number(b.id));
  const sourceOrderedItems = [...items].sort((a, b) => sourceOrderOf(a) - sourceOrderOf(b) || Number(a.id) - Number(b.id));
  const $ = (id) => document.getElementById(id);
  const ui = {
    practiceScreen: $('practice-screen'), libraryScreen: $('library-screen'), practiceScreenTab: $('practice-screen-tab'), libraryScreenTab: $('library-screen-tab'), libraryCount: $('library-count'), libraryResultCount: $('library-result-count'), librarySearch: $('library-search'), libraryList: $('library-list'), libraryEmpty: $('library-empty'),
    total: $('total-count'), tabs: [...document.querySelectorAll('.mode-tab')], randomPicker: $('random-picker'), randomPlay: $('random-play'), orderedPlay: $('ordered-play'), numberedPlay: [...document.querySelectorAll('[data-start-number]')], picker: $('topic-picker'), topic: $('topic-select'), topicPlay: $('topic-play'), topicCount: $('topic-count'),
    topicSpeechButtons: $('topic-speech-buttons'), topicSpeechBatchPlay: $('topic-speech-batch-play'), topicSpeechBatchStatus: $('topic-speech-batch-status'), topicSpeechCard: $('topic-speech-card'), topicSpeechTitle: $('topic-speech-title'), topicSpeechText: $('topic-speech-text'), topicSpeechIndex: $('topic-speech-index'), topicSpeechWordCount: $('topic-speech-word-count'), topicSpeechGenerate: $('topic-speech-generate'), topicSpeechPlay: $('topic-speech-play'), topicSpeechStatus: $('topic-speech-status'),
    modeLabel: $('mode-label'), number: $('item-number'), topicLabel: $('item-topic'), source: $('source-page'), en: $('english-quote'), enJa: $('english-japanese'), speak: $('speak-button'), pause: $('pause-button'), modelSpeed: $('model-speed'), repeatTwice: $('repeat-twice'), repeatThree: $('repeat-three-button'), modelLoop: $('model-loop-button'), speechStatus: $('speech-status'), previous: $('previous-button'), previousTen: $('previous-ten-button'), previousFifty: $('previous-fifty-button'), next: $('next-button'), orderedNext: $('ordered-next-button'), nextTen: $('next-ten-button'), nextFifty: $('next-fifty-button'),
    series: $('series-bar'), seriesStatus: $('series-status'), stop: $('series-stop'), record: $('record-button'), recordStatus: $('record-status'), recordList: $('record-list'), recordAll: $('record-play-all'), recordTrio: $('record-model-trio'), recordClear: $('record-delete-all'), recordCount: $('record-count'), install: $('install-button')
  };
  let mode = 'random', current = null, series = null, seriesTimer = null, quoteAudio = null, quotePlaybackActive = false, speechVersion = 0, recorder = null, recordingParts = [], recordStream = null, allRecords = [], playbackQueue = [], playbackAudio = null, recordPlaybackRun = null, trioPlayback = null, recordObjectUrls = [], installPrompt = null, recordingStarting = false, recordSavePending = false, recordDeletionPending = false;
  let randomHistory = [], randomHistoryPos = -1;
  let topicSpeechActive = false, topicSpeechVersion = 0, topicSpeechAudio = null, topicSpeechManifestPromise = null;
  let topicSpeechBatchActive = false, topicSpeechBatchVersion = 0, topicSpeechBatchAudio = null, topicSpeechAssetsById = new Map();
  const topicSpeechSlugs = { '意味と思索': 'meaning', '学びと思考': 'learning', '行動と内省': 'action', '発音と身体': 'voice', '表現と学習': 'expression', '社会と人との関係': 'society' };
  const playbackRates = [0.5, 0.75, 1, 1.25, 1.5, 2];
  let modelPlaybackRate = 1;
  let dbPromise;
  const functionWords = new Set(`a an the i me my you your yourself we our ourselves they them their themselves he him his she her it its this that these those who whom whose which what when where why how another each every either neither all no any some as at by for from in into of on onto out over under with within without after before against between beyond through to than like and or but so because if while although though unless until whether then instead rather not do does did can cannot could may might must shall should will would am is are was were be been being has had ought`.split(' '));
  // Each entry is a complete, independently written B2-level speech inspired by this topic's maxims.
  const topicSpeechSets =   {
      "意味と思索": [
          "Meaning doesn't always arrive as a neat answer. Sometimes a phrase changes how the present moment feels, even after its exact wording has faded. I like that idea because it leaves room for life to be understood through practice, not just explanation. A word matters when it helps us spot something we couldn't quite see before. I can leave meaning open while I notice what remains.",
          "We often want every practice to mean something clear. But uncertainty can be handy too. It keeps us from turning one hard moment into a permanent label for ourselves. A story can hold mixed feelings and unexpected changes without pretending they were planned. Maybe understanding begins when we let an experience stay complicated for a while. More than one meaning can grow from the same experience.",
          "A body isn't just a container for ideas. It's where the world becomes touch, sound, tension, warmth, and movement. Thinking about meaning this way changes the question from what does life mean in general to what is happening in this moment. The answer may be small, physical, and still worth paying attention to. Some things become clearer when I give them enough time.",
          "It's tempting to treat identity as a solid thing we must protect. Yet our sense of self shifts with relationships, places, and whatever we are paying attention to. That does not make us unreal. It means we are responsive. I find more freedom in asking what is taking shape now than in trying to defend one fixed picture of myself.",
          "Not knowing can feel frustrating, especially when we want a quick explanation. Still, a uncertainty keeps our attention open. We can listen longer, spot details, and let a better question appear. There's no need to turn every pause into a failure. Sometimes the most honest thing we can say is that we haven't understood it yet. Uncertainty can be part of understanding, not reason to stop.",
          "The same event can feel different when we meet it from another angle. That doesn't mean facts are meaningless; it means our attention helps shape what becomes key. A handy story can bring surprising details into view and give them somewhere to belong. I want stories that make life more workable, not ones that explain everything away. Meaning can emerge slowly from the details I almost overlooked.",
          "Words can help us understand an practice, but they can also close it too soon. A quick label may make uncertainty easier to manage while hiding what is actually happening. It helps to pause before naming everything. We can spot our breathing, surroundings, and reactions first, then choose words that stay close to what we can honestly say. The story stays alive when I leave room for change.",
          "When I try to control every feeling with an explanation, I miss how it's changing in my body. feelings often arrive gradually, through shifts in attention, breath, and energy. They don't always need a perfect reason before we can spot them. Letting a feeling move at its own pace can tell us more than arguing with it. I'm allowed to keep a question open for longer.",
          "The world isn't something we only look at from a distance. We touch it, move through it, and are changed by what pushes back. Our surroundings shape what seems possible, while our actions alter those surroundings in small ways. Knowing the world may begin with contact: a real response between a living body and what it meets. A moment need not be solved before I can learn.",
          "It is easy to believe that saving a thought means we have learned it. A note can preserve the words, but it can't do the work of letting them change how we spot and act. The deeper question is what remains in our habits after the sentence is forgotten. Memory matters most when it becomes part of how we live.",
          "A mistake doesn't have to become a story about who we're. We can recognize what happened without repeating the scene in our minds for days. That leaves room to answer, repair what can be repaired, and move on. Meaning isn't the same as blame; sometimes it's simply the next choice we make with care. An unfinished thought may still be worth carrying with me.",
          "Art may be less like a finished object and more like something that keeps happening. A gesture, a pause, or a change in attention can make an everyday moment feel newly present. This view doesn't make the object worthless. It reminds me that its meaning also depends on what bodies spot, remember, and bring to it. I don't need to name every feeling immediately today.",
          "Life includes endings, and pretending otherwise can make them harder to face. If we see ourselves as part of a larger flow, an ending can belong to life without being called easy or pleasant. That perspective offers no simple comfort. It only makes space for change, grief, and the fact that living things can't hold still forever. A new question can change how the old answer looks.",
          "A handy idea is not always the one that sounds most certain. Sometimes it's the one that helps us stay with a real question instead of covering it with familiar language. I want to use concepts as tools for looking, not as walls around practice. The moment a theory stops helping us spot, it may be time to loosen it.",
          "There's no need to meet every expectation just to have a life that feels real. Other people's hopes may shape us, but they do not have to decide every next step. I can listen without handing over my whole sense of direction. There is value in noticing what matters to me before turning it into a performance for anyone else.",
          "An emotion isn't just pleasant or unpleasant. It can feel warm, dense, wide, or shaky, almost like something we can touch. That changes how I talk about being moved. Instead of asking whether a feeling is good or bad, I can notice its texture. Those details may tell me more than a quick label ever could, right now. An answer can stay incomplete and still help me see clearly.",
          "A small surprise can stay with us longer than a huge shock. We like to recognize a pattern, but we also want one detail to shift our view. If everything is predictable, we get bored; if nothing makes sense, we tune out. The sweet spot is a little gap between what we expect and what actually happens. A small surprise can change the feel of an ordinary day.",
          "Explaining a feeling doesn't have to drain it of its power. Sometimes an explanation gives us a clearer place to stand, while one part of the experience stays open. That leftover space can make us curious again. I don't need to choose between understanding something and being moved by it. A good explanation can leave room for both. The body may notice a change before I can explain it.",
          "My body may respond before I know what the moment means. My breath changes, my shoulders tighten, or my stomach shifts, and only later do I tell myself a story about why. That doesn't make the feeling false. It reminds me that meaning can grow from a physical response instead of arriving as a finished thought. Some questions grow richer when I leave space around each one.",
          "Music can nudge the rhythm inside us. A beat may change our breathing or the way we hold tension, and then the brain reads those changes as a shift in feeling. I like this idea because it gives the body a real part in emotion. Sometimes a song moves me before I can explain what it brings up. A feeling can be real even when its cause stays uncertain.",
          "I can understand most of an idea and still miss one small piece. That little gap keeps me listening. If I already know exactly what comes next, my attention may drift; if I understand nothing, I may give up. A small, manageable question is often enough to make me want to stay with a thought. I learn from what remains after the first explanation fades away.",
          "When a phrase like feeling unsettled fits, it can point to an experience that is hard to describe directly. It's a way of speaking from skill and sensation, not a precise technical definition. I can use that phrase as a starting point, then notice what the feeling is like for me. The words don't have to finish the work. A pause lets new details arrive before I settle on meaning.",
          "Some words keep their value because they've lasted through changing times. That doesn't mean every old saying is automatically right. It means a phrase may be worth a closer look if people have kept returning to it. I want to ask what it still helps us notice today, and what might need to change in how we read it. Not every useful insight needs to become a final answer today.",
          "We don't always need to turn every feeling into a neat lesson. An experience can matter before we know exactly what it means. I can remember the sound, the room, or the way my body felt without forcing a conclusion. Sometimes that unfinished part is what makes the moment stay with me. A story can guide me without explaining every part of life.",
          "A new idea may feel worth hearing because I can sense another person behind it. Their way of seeing the world gives me a reason to listen, even if I don't agree right away. Empathy doesn't require me to copy their view. It helps me make room for what their idea means to them. Uncertainty can keep my attention awake instead of shutting it down.",
          "If I don't fully understand my own thought, I shouldn't expect someone else to understand it perfectly. That can be a helpful way to relax. I can share what I have, notice what gets through, and leave the rest open. Communication is still worth trying, even when the idea isn't clear enough to explain all at once. What feels unclear to me may still matter deeply to someone.",
          "People often move toward the easier option, especially when they're tired. I don't have to treat that as a moral failure. It may simply show what the current situation makes easy. If I want to act differently, I can look at the setup around me. A small change in the surroundings can make another choice feel possible. Careful listening makes room for meanings I could easily miss today.",
          "A sudden new idea can feel as if it came from nowhere. Maybe it was taking shape in the background while my attention was elsewhere. My energy and mood may affect what I notice, but that doesn't mean one chemical explains everything. I can be curious about the process without pretending I know the exact cause. An idea can change habits long after I forget its wording.",
          "We can be grateful when life feels good and still look for a new challenge. Comfort can help us recover, but staying comfortable forever may narrow what we try. I don't need to reject a peaceful life. I can enjoy what works now and still make room for something that asks me to grow. One difficult day need not define the story of my life.",
          "It might sound comforting to imagine becoming a totally different person, but that change would only answer one part of the problem. My own relief wouldn't automatically help everyone around me. That thought brings me back to the people I can actually meet and support. Small acts in shared life can matter beyond my private story. I can hold a question gently without forcing it to disappear."
      ],
      "学びと思考": [
          "Learning a language is more than collecting rules. It means becoming able to join a shared activity, spot what others are doing, and answer in ways that make sense there. Grammar helps, but it can't prepare us for every moment. We also need practice hearing patterns, trying them out, and adjusting through real interaction. Practice teaches me things that an explanation alone cannot show.",
          "Watching someone skilled can teach us things that an explanation can't. We spot timing, pressure, small changes, and what happens just before an action. Then we try, get feedback, and try again. Words can point toward a handy detail, but learning often depends on seeing and feeling how the whole action comes together. I learn more when I try, notice, and try again.",
          "A test is handy when it gives us something to learn from. A score alone can't tell us what to do next, and a weak result does not have to define our ability. It is better to look closely at which questions caused trouble and what kind of practice might help. The result matters when it changes our next attempt.",
          "Finishing a book isn't the only way to make progress. We can stop at a real point without treating the rest as a debt. The amount completed is only one measure; choosing where to pause is part of learning too. A clear stopping place can help an idea settle and make it easier to return with fresh attention. Feedback can change the way I approach the next attempt.",
          "A good teacher can't control every moment of a student's attention. What happens in class matters, but much learning takes place later, when students are on their own. Class time can offer a handy question, a model, or a new way to look. The goal is to change what learners spot and try after the lesson ends. Understanding grows when I connect ideas to what I do.",
          "People learn more than instructions. They watch how others handle uncertainty, make choices, and answer when something goes wrong. That's why a teacher's example matters alongside the lesson plan. A living model doesn't provide a script to copy exactly; it gives learners something concrete to observe, question, and adapt to their own situation. I need room to experiment, not only steps to follow.",
          "A tool can make learning easier or quietly decide what kind of learning is possible. If it gives people room to explore, make choices, and understand their own actions, it supports independence. If it only directs every step, learners may become dependent on the system. The design of a tool shapes the learner's role from the start. Skill grows through focus, repetition, and changes that work for me.",
          "We often learn by trying a form before we fully understand it. Repeating the pattern gives the body and mind time to spot what words alone can't explain. Later, the learner can make the form their own. Practice isn't just preparation for understanding; sometimes it's the way understanding begins to take shape. A lesson matters when it changes what I notice afterward.",
          "It helps to step outside the ideas that already feel comfortable. That doesn't mean rejecting everything familiar or chasing novelty for its own sake. It means allowing a different view to test what we assumed. This willingness can be learned through small choices: ask another question, listen longer, or try a method that does not feel automatic yet. I can leave a book unfinished and still carry forward.",
          "When a skill becomes more automatic, attention is free to move elsewhere. A learner who no longer has to plan every small movement can spot timing, meaning, or the other person. This doesn't mean practice is over. It means one part of the work has settled enough for a new question to become visible. The next question often appears while I'm practicing alone.",
          "A lesson shouldn't treat a person as a set of separate abilities that can all be taught in isolation. Real action depends on the body, the surroundings, other people, and the task at hand. Breaking things down can help, but the pieces still need to come back together. We learn best when practice reconnects them to use. I learn by seeing, trying, and hearing what really changed.",
          "Feedback works best when it gives us something specific to try. General praise or criticism can be hard to act on, while one clear observation can change the next attempt. We do not need to fix everything at once. spot one detail, test a small adjustment, and pay attention to what changes. That is a practical way to keep learning.",
          "A person can imitate a model and still bring something personal to the result. At first, copying gives us access to a pattern we couldn't invent alone. With practice, the pattern meets our own body, voice, and choices. Learning doesn't end when we can reproduce the example; that's often when our own style can begin. Teaching helps when it leaves space for learners to discover.",
          "Remembering a fact is different from being able to use it at the right time. We need chances to bring knowledge into different situations and see what still works. That process can feel less tidy than memorizing a list, but it creates more flexible learning. The point isn't only to recall information; it's to answer with it. I can remember a practice through what my body learned.",
          "Sometimes the best learning happens when there's no immediate result to show. A question can stay with us while we work, talk, or rest, and a connection may appear later. We can't force every insight on schedule. It helps to give ideas time, while staying curious enough to recognize them when they arrive. Progress isn't a straight line, and practice still matters.",
          "Focused listening gives us practice guessing what comes next. We hear a familiar phrase begin, use its rhythm and meaning as clues, and prepare for the next words. Then we check whether our guess was right. Listening isn't just receiving sound; it's an active skill. The more we do it, the more quickly we can respond in conversation. Steady practice gives prediction a stronger base than quick explanations alone.",
          "A good lesson doesn't have to make every step automatic. A little uncertainty can keep our attention awake, as long as we still have enough clues to follow. That's why practice should feel possible but not completely predictable. When I understand most of what's happening, I can use the harder part to build a new skill. A small mistake can show me where attention needs more practice.",
          "Mastery may eventually feel like getting bored with an action. I've repeated it so often that nothing surprises me anymore. That doesn't mean the practice was useless. It may mean the skill has settled into daily life and stopped demanding all my attention. I can notice that point and decide whether to keep going or move on. Listening closely helps my mind prepare for what may come next.",
          "When I'm new to a skill, one good reaction from the audience doesn't prove I can repeat the result. It may have been luck, or the situation may have helped. I shouldn't build a whole judgment from one response. My first job is to keep practicing, gather more experience, and learn what I can control. I can respect a teacher without carrying all their expectations home.",
          "A learner may worry about meeting a teacher's hopes. That pressure can make each lesson feel like a test, and quitting may start to look like relief. I want to remember that another person's expectations aren't the whole point of learning. I can take a slower path and still make real progress. Rest gives ideas room to connect with what I already know.",
          "When my brain is worn out, even a familiar task can feel much harder. I need to pay attention to how much mental effort I'm using, not just how many tasks I've finished. A short break or a simpler next step may protect my focus. Rest can help me learn more than pushing through every time. Repeating a skill can feel ordinary before it starts feeling natural.",
          "Reading an explanation can make a skill seem clear, but my body may not know what to do yet. I need a chance to try the movement, hear the result, and adjust. That gap between knowing the words and doing the action is normal. Practice helps the idea become something I can use. Learning becomes deeper when I try the idea in real situations.",
          "A practice partner can change from one round to the next, and that's useful. I have to respond to the person in front of me rather than repeat one fixed plan. If I can stay balanced with different partners, the skill is becoming more reliable. The point is to adapt while keeping my own body organized. A good response can encourage me without proving lasting progress today.",
          "Feedback can help, but I don't have to treat every comment as a command. I can ask what I noticed, what the other person noticed, and whether the next try feels better. That way, feedback becomes material for learning instead of a judgment about my worth. I stay involved in deciding what to practice. It is fine to pause when my mind needs some room.",
          "Sometimes we keep studying because we think stopping early would disappoint someone. But learning isn't a promise to keep going forever. I can decide whether this activity still matters to me, and I can pause without calling myself a failure. A choice made honestly may be healthier than staying only to meet an expectation. A helpful question can guide practice better than a perfect score.",
          "The easiest way to learn a new phrase is often to hear it in use. Its timing and surrounding words can tell me more than a definition by itself. I can guess the meaning, listen again, and notice what changed. This small cycle of prediction and checking helps language feel connected to real conversation. Working with different partners teaches me to adjust without losing balance.",
          "A tool can shape the kind of learner I become. If it lets me choose, explore, and see what my actions do, I get to take part in my own learning. If it gives me every answer before I can think, I may stop asking questions. I want tools that support my choices instead of making them for me. I remember more when ideas become part of my daily choices.",
          "It's easy to believe that finishing every page means I've learned the material. But a book can be useful even if I stop before the last chapter. I can keep one idea and try it in real life. What I do with an idea matters more than whether I completed a reading list. A hard passage can become familiar through patient, focused listening practice.",
          "Age can make unfamiliar things feel like extra work. A large surprise may be tiring when I've spent years building ways to predict what will happen. I don't have to judge myself for that reaction. I can choose which new things are worth the effort and give myself time to adjust. Boredom may signal that a skill is ready for another challenge.",
          "Practice doesn't always produce a neat result on the same day. An idea may sit in the background while I do something else, then make sense later. I can't force that moment, but I can give it good material to work with. Staying curious and coming back to the task keeps learning alive. I can keep learning without turning every lesson into a test."
      ],
      "行動と内省": [
          "Starting can be the achievement for today. When a task feels too large, waiting for motivation often makes it heavier. A small beginning gives us information: what the work is like, where it catches, and what might come next. We don't have to promise a perfect finish before we begin. The first step can be enough to change the situation.",
          "When we focus too hard on controlling each movement, the whole action can become stiff. It may help to sense the larger shape of what we're doing and let familiar skills support us. Attention still matters, but it doesn't have to micromanage every part. Sometimes a less control makes room for a more coordinated response. A small change in posture can shift the whole movement.",
          "Old habits are handy until they keep answering a situation that has changed. If a response feels late or forced, it may be worth noticing what familiar pattern took over. We can look for a different cue rather than simply trying harder. A small change in timing or attention may help the next movement become more available. I can spot tension without letting it choose my move.",
          "Effort does not always mean adding more force. When we tense one part of the body, other parts may have to compensate, and the action can lose its balance. A quieter center and a softer grip can let power travel with less strain. The handy question is not how hard can I push, but what is preventing movement from flowing.",
          "If a movement feels unnatural, self-criticism usually adds another layer of tension. Instead, we can ask what conditions make the action easier to sense and adjust. maybe the pace is too fast, or attention is too narrow. Trying a different setup gives us a way forward. We learn more from a small experiment than from repeating the same judgment. I feel the ground under my feet before I move.",
          "The beginning of an action can shape everything that follows. A breath, a shift of weight, or a glance may prepare the body before the obvious movement starts. Paying attention to that preparation can make action feel less rushed. We don't need to add a dramatic gesture; often the clearest change is a more settled start. Looking outward helps me answer to what is actually happening.",
          "Being absorbed in a task does not require strain. We can stay alert while allowing some details to happen without constant commentary. Watching posture or breath lightly may help us spot what is changing, as long as the observation does not become another demand. The aim is a kind of attention that keeps us involved without making the body freeze.",
          "When we feel behind, forcing a faster response can make us even less able to read the moment. It may be more handy to return to the cue that is actually present instead of reacting to our idea of what should happen next. A little space between expectation and action can help us move with the situation, not chase it.",
          "A practice doesn't always need to become more intense to become more handy. Repeating an action with curiosity can reveal details that effort alone misses. We might spot where balance shifts or when the breath changes. Those observations offer practical choices. Enjoying the process isn't a distraction from improvement; it can be what keeps attention available. When I pause, I can choose a more natural response.",
          "Some tasks get easier when we stop demanding that every attempt prove something about us. A single action can simply be an action: a line written, a phrase spoken, a step taken. That reduces the pressure to perform an identity. We can pay attention to what the task asks for now and leave the larger judgment for another time. My body finds a small adjustment before I can explain it.",
          "The body often knows a transition before we explain it. Relaxation can give way to movement quickly when we don't hold on to extra tension. This doesn't mean being passive; it means keeping readiness without bracing too early. A responsive body can act decisively because it has not spent all its energy preparing for a threat that is not here.",
          "A pause isn't always wasted time. It can give attention a chance to catch up with the body and let the next action become clearer. We may spot a sound, a shift in balance, or the other person's timing. Then movement can grow from what is happening instead of being pushed out by impatience. I can practice the beginning until it feels less hurried.",
          "Improvement becomes more natural when we know a skill well enough to spot the next small chance. We don't have to invent a plan for every session. Curiosity may point out a place to adjust, then practice tells us whether it helped. The work is still ours, but ideas can come from close attention rather than pressure. Letting go of one habit can make another option visible.",
          "Self-observation can help, but replaying every mistake isn't the same as learning. We can recognize an error, take the information it offers, and let the next attempt be new. Rehearsing blame keeps attention tied to what has already happened. A short review followed by a concrete next step is usually kinder and more handy. It helps to act from the present, not old momentum.",
          "A good action isn't always the biggest or most noticeable one. Often it's the smallest movement that fits the moment and leaves room for what follows. When we stop trying to impress ourselves, we can sense whether the action is doing its job. Restraint is not a lack of energy; it can be precise timing. Relaxation and readiness can belong together naturally in one movement.",
          "Trying to make another person do something can put pressure into the whole interaction. I start watching for the result I want instead of responding to what's actually happening. That often makes things worse. It may help to focus on my own next move and give the other person room to choose what they do. A small action can teach me more than another plan can.",
          "I don't need to make doing something well my final goal. If I focus only on getting the best result, I may lose sight of why I chose the activity. I can care about the work while leaving room for mistakes, curiosity, and change. A good result can be welcome without becoming the only reason to continue. I can notice failure without letting it decide my next step.",
          "Instead of asking how to stay calm in every situation, I can ask what I'm doing that makes my body more activated. Maybe I'm pushing myself to talk without a pause or checking constantly to see if I'm nervous. Removing one source of pressure may be simpler than trying to add a perfect calming technique. People change more freely when they do not feel pushed around.",
          "People tend to choose the easier path. If I know that about myself, I can make the action I value easier to begin. I don't have to rely on willpower every minute. Put what I need nearby, remove one distraction, or make the first step smaller. The setting can support a choice before I have to force it. Removing one source of strain can make the next choice easier.",
          "When I try something on the spur of the moment and it fails, I can learn from what happened. That's often how I grow: I take a chance, notice the result, and reflect afterward. Maybe this pattern makes me lucky, because I keep finding new information. A mistake can become a useful part of my process. I can follow my values without demanding a perfect result today.",
          "I don't have to treat whatever I'm feeling right now as a final verdict. A mood can be strong without telling the whole truth about my life. I can notice it, take care of what needs attention, and wait before making a major decision. Letting a feeling pass is an action too. Trying uncertain things often gives me useful information about myself, too.",
          "When life feels rosy, I can enjoy it without settling into the same routine forever. A new challenge may make me feel uncertain, but that doesn't mean I should avoid it. I can choose one manageable experiment and see what it teaches me. Being content and staying curious can go together. A calm breath can help me choose what to do next.",
          "If I keep reacting to every difficult moment by trying harder, I may miss what needs to stop. Sometimes I do too much: I rush, over-explain, or monitor myself so closely that I add pressure. Taking one thing away can give the situation room to change. Doing less can be an intentional choice. My feelings deserve attention without becoming commands that I must obey.",
          "A small action can teach me more than a long plan that never leaves my notebook. I can try one version, notice what happened, and decide what to adjust. This doesn't mean acting carelessly. It means letting real experience inform the next step instead of waiting until every uncertainty is gone. I can change my surroundings to support the habits I value.",
          "My energy changes, so my plans may need to change too. A schedule that ignores tiredness can make every task feel like a fight. I can pay attention to when my focus is good and put demanding work there. Adjusting the conditions isn't giving up; it helps me act in a way I can sustain. A setback becomes useful when I accept it and continue living.",
          "I don't need to fix someone else's mood before I can be present with them. That sense of responsibility can make me tense and less able to listen. I can offer attention, ask what they need, and accept that the answer belongs to them. Care doesn't mean taking control of another person's experience. I do not need to make doing well the final goal.",
          "A setback is something that happened, not proof that everything will go wrong. I can accept the result without pretending it was fine. Then I can ask what still matters and what my next step could be. Learning to live through an imperfect outcome may be more useful than expecting every plan to work. When one approach fails, I can try a smaller next step.",
          "A value matters when it shows up in the way I spend my time. If I care about listening, I can make room for a real conversation. If I care about health, I can prepare a routine that fits my day. My surroundings can make value-based action easier than relying on good intentions alone. New challenges can keep a comfortable life from becoming too narrow.",
          "Sometimes I keep going because stopping would feel awkward, not because the activity still fits me. I can ask whether I want to continue when nobody else is watching. That question won't decide everything, but it can help me hear my own preference. I deserve to make a choice that feels honest. I grow by acting, noticing what happened, and then choosing again.",
          "I can look at what did not work without turning the whole day into a failure. Maybe one part went differently from what I expected, while other parts were fine. Naming the specific problem keeps it manageable. Then I can respond to the real situation instead of arguing with a harsher story about myself. There is room to stop, rest, and begin again tomorrow morning."
      ],
      "発音と身体": [
          "Before speaking, it can help to let the breath out fully and then take a light breath in. The throat may stay easier when it is not asked to hold extra tension. This is not a trick that guarantees a perfect voice. It is a simple way to give the body a calmer starting point and spot how speech feels.",
          "A voice can invite someone into a rhythm without trying to overpower them. When we push too much volume, we may lose the chance to hear the other person's response. A steadier voice leaves space for listening and adjustment. Speaking clearly doesn't require pressing harder; often it means finding enough support and letting the sound carry naturally. I don't need to push volume to sound engaged.",
          "Sound is something we can learn through the body, not only through technical labels. We can spot where a tone vibrates, how breath supports it, and what changes when the jaw softens. Those sensations give us practical information for the next phrase. Gradually, the body remembers a sound more reliably than a long list of instructions. Rhythm helps me speak without rushing ahead of the listener.",
          "Rhythm helps people feel how a voice is moving. A slight pause can make a thought easier to follow, while a steady pace can create a sense of ease. These choices are part of meaning, not decoration added afterward. When speaking feels rushed, listening for the rhythm may help us reconnect words with breath and attention. A calm start can make the rest of the speech easier.",
          "If the voice starts to feel heavy at the back, the sound may be losing its forward ease. Rather than forcing it louder, we can return to a comfortable breath and spot where the tone seems to travel. Small changes are easier to judge than a big push. The goal is a voice that stays available and responsive. When I pause, the sound can settle before I keep.",
          "Our posture can affect how easily breath and sound move. Instead of holding the body in a perfect pose, we can spot where unnecessary effort has collected. A small release in the shoulders or jaw may create more room for the next phrase. The body doesn't need to look impressive; it needs enough freedom to support speech. Clear speech comes from practice, not from extra force alone.",
          "Listening is part of speaking well. While we talk, we can spot the other person's face, pauses, and small changes in attention. That information can guide volume and pace. We aren't reading minds; we're responding to visible cues. Speech becomes more connected when our own words leave enough attention available for the person receiving them. My voice can invite others without taking over the room.",
          "A clear sentence is easier to follow when each phrase has a shape. We can let key words receive a more energy and allow smaller words to connect them. That doesn't mean exaggerating every accent or pause. It means giving the listener a path through the sentence, supported by breath, timing, and a relaxed mouth. I spot more by hearing how a phrase takes shape.",
          "Writing something by hand before saying it can help us spot what we actually want to express. The hand moves at a different pace from speech, leaving room to choose and revise. Then the spoken words can feel more grounded. The point isn't to memorize a script exactly, but to let the thought settle into a form we can say.",
          "A familiar phrase can come out more easily when we stop treating every sound as a separate problem. Practice lets small movements join into a flow. Once that happens, attention can return to the listener and the meaning. The voice grows through repeated use, but each repetition needs some variety to keep the sound connected to real communication. My words can reach a listener at a natural pace.",
          "When someone else is tense, it's easy for our own body to tighten in response. We can spot that pull without obeying it. If the breath stays easy, our voice may remain calm enough to make room for a different pace. We can't control another person's state, but we can choose whether to add more pressure. A space between ideas helps listeners follow each idea.",
          "A voice doesn't need to be loud to be present. People can hear steadiness in a sound that's well supported and directed toward them. Pushing can make timing less predictable and listening harder. It may help to use only the energy the phrase needs, then allow the next response to shape what comes after it. A sentence's sound matters as much as its chosen words.",
          "A short pause before speaking can help the body arrive with the thought. We don't have to fill every silence while an idea is forming. Letting a breath settle gives us time to spot what matters and how to say it. A pause can make speech feel more deliberate without making it formal or overly rehearsed. I can hear when my voice begins to press hard.",
          "The way we move while speaking can either crowd or support the words. A gesture may help when it grows from the thought, but extra motion can pull attention away. We can watch what the body is already doing and let it become simpler. Clear speech often comes from coordinated movement, not from adding more signals. Good timing helps a phrase get its meaning across to someone else.",
          "A natural speaking rhythm isn't the same for everyone or every situation. Some thoughts need room; others become clearer when they move along. We can listen for the pace that lets both people stay involved. The handy measure is whether the sound carries attention and meaning, not whether it matches a fixed idea of confident speaking. My voice feels clearer when my body is not braced.",
          "On stage, my mouth can go dry even when I don't feel especially nervous. The body may be responding to the situation before my thoughts catch up. If I only ask whether I'm anxious, I could miss the early signs. Noticing my mouth, breath, and tension may give me a better read on what's happening. Clear speech begins with noticing how sound moves through my mouth.",
          "If an improvised personal story dries out my mouth in class, I shouldn't expect it to feel easier on stage. I can stop using that kind of opening and prepare a short, familiar introduction instead. Planning doesn't make the performance less personal. It gives my body fewer surprises to deal with before the main part begins. A relaxed jaw gives each word more room to take shape.",
          "My sense of what's happening inside my body can be clear one day and unreliable the next. I want that inner sensor to become steadier, so I can notice changes early and with more confidence. That will take practice. I can compare what I feel with what happens next, and learn without demanding perfect accuracy right away. Listening to natural rhythm helps my own speech find its pace.",
          "Pronunciation feels like a dance inside the mouth. The tongue, lips, breath, and jaw all move in time, and one small change can affect the sound. Thinking of it as a dance helps me stop treating each sound as a static target. I can listen to the rhythm and let my mouth practice the movement. I can notice dryness early without judging myself for it today.",
          "A frog's call can make me notice sensations inside my body. Maybe the sound draws my attention to my breathing or to a quiet feeling I hadn't picked up before. I don't have to explain exactly why it happens. I can listen for a while and see what changes in my attention and body. A small movement can help the whole phrase feel connected today.",
          "Music doesn't only reach the ears. Its beat can shift the body's own rhythm, then the brain may read that shift as an emotional change. When a song moves me, I can notice what happened in my breathing or posture before I name the feeling. Listening becomes a way to learn how sound meets the body. Breath and voice work together before I can explain the feeling.",
          "My body might tense up before I have a clear thought about the situation. I can notice that early response without turning it into proof that something is wrong. A tense jaw or shallow breath is information, not a verdict. If I respond with a pause and a slower exhale, I may have more choice. Looking across the room helps me arrive fully in the space.",
          "When I stand in front of people, my body is already part of the performance. The way I breathe, balance, and look around changes how I can speak. I don't need to force an impressive posture. I can find my feet, let my attention widen, and begin from a position that feels steady. Practice with many partners helps my body stay steady and open.",
          "Sometimes I focus so hard on speaking clearly that my mouth becomes stiff. That can make the sounds less natural, not more. I can practice the movement slowly, then let the phrase move at an ordinary pace. Clear speech comes from coordination, not from holding every muscle in place. I can speak clearly without trying to control every listener's response.",
          "The room, the floor, and the people around me all affect how my body moves. Paying attention to those things can help me feel grounded instead of trapped in my own thoughts. I can notice where the space opens and where my weight rests. That information helps me respond to the actual moment. A sound becomes easier when I let my mouth move freely.",
          "I don't have to wait until I feel nervous to prepare for physical changes. My mouth may dry out, my shoulders may lift, or my breathing may speed up before I name an emotion. Those signs can be useful early clues. I can respond to the body I have, not the mood I think I should have. The body's first signal deserves care before I name its cause.",
          "A movement can become easier when I stop adding force. If my shoulders are raised and my jaw is tight, my body may be working against itself. I can soften one place and see what changes. Relaxation doesn't mean going limp; it means giving the movement a little more room. Slowing down lets me hear the shape of each word clearly.",
          "Working with different partners teaches me whether I can keep my balance in changing conditions. I can't control exactly how another person moves, but I can keep noticing my own center and respond. That skill grows through practice with many people. The aim is to stay organized without becoming rigid. Music can shift my inner rhythm before I notice emotion, too.",
          "A steady voice doesn't come from trying to sound confident every second. It can come from breath, timing, and a body that's allowed to move naturally. I can pause, feel my feet, and let the next sentence arrive. That may work better than checking constantly whether my voice sounds nervous. A grounded stance gives my voice a steadier place to begin.",
          "When I notice an idea suddenly, I can be curious about what my body and attention were doing beforehand. My mood may play a part, but I don't need to name one simple cause. I can write the thought down and return to it later. Not every inner change needs an immediate explanation. Warm attention can make even a simple sentence feel alive today."
      ],
      "表現と学習": [
          "An example can show us what is possible, but copying it perfectly isn't the end of making something. The pattern has to pass through our own attention, body, and choices. With practice, we begin to understand what can change and what gives the work its shape. That's where a personal style can start to appear. I enjoy working more when attention stays on the task.",
          "A performance is built moment by moment, so the future can offer clues about what to do now. We can imagine how an audience might receive a choice, then decide whether to follow or surprise that expectation. This isn't about guessing perfectly. It's about staying aware of the people watching and letting their attention matter. Repeating a form can create room for new choices later.",
          "Improvisation doesn't mean that anything can happen without limits. We still work with time, bodies, materials, and the audience's memory. The interesting question is what remains possible inside those conditions. If we accept the limits honestly, a small choice can open a new direction. Freedom may come from responding to what is here rather than pretending there are no boundaries.",
          "A small, accurate action can make a scene feel true. Big emotion alone doesn't guarantee that an audience will believe it. People spot whether timing, gesture, and intention fit together. When each part has a clear reason, the whole can become convincing without being pushed. Attention to detail gives expression something solid to rest on. Small, accurate actions can make an imagined situation feel real.",
          "Showing how talented we're can become a distraction from what we are trying to express. The audience may see the effort to impress more clearly than the idea itself. It helps to ask what the moment needs, then let the work serve that need. Expression often feels stronger when we stop making ourselves the main subject. Each movement should stay clear and easy to follow closely.",
          "A style may look like a set of limits, but a familiar way of working can also free attention. When basic choices no longer need to be solved every time, we can explore more subtle changes. Skill gives us room to play. The goal isn't to become trapped in a formula, but to make a form flexible enough to use.",
          "Repeating the same action doesn't always repeat the same meaning. The context shifts, our attention changes, and the audience brings its own memory. A familiar gesture can feel different because of what now surrounds it. That's one reason practice can stay alive: repetition gives us a stable shape in which new details can appear. I can follow a model and still make my choices.",
          "An audience is part of what makes a performance happen. Their attention, expectations, and memories affect how a choice lands. We can't control exactly what they will think, but we can spot the rhythm of their response and adjust. Performing isn't sending a finished message across a gap; it's working with the room as it changes. Timing and rhythm can change the feeling of simple words.",
          "Imitation is one way people pass skills and culture to each other. We observe, try, and slowly make a borrowed pattern fit our own way of moving. Copying doesn't have to erase individuality. The choices we make about what to spot, keep, and change can reveal something of ourselves even while we learn from another person. I learn a style by trying it in real situations.",
          "Emotion does not always need to be forced before expression begins. A clear tempo and rhythm can give the body enough structure for feeling to emerge. This is handy because it shifts attention from trying to look moved toward doing the small actions that shape the moment. The practice can grow from the work rather than being demanded in advance.",
          "Art isn't only the object left at the end. It can also be the process of noticing, choosing, and responding while something is being made. That perspective makes room for uncertainty without calling the work meaningless. A finished piece matters, but so does the attention that brought it into being and the changes that happened along the way. I prefer an honest detail to a showy, empty display.",
          "Practice becomes less mechanical when we pay attention to how an action is made. The same line can feel different depending on where it begins, how it travels, and where it stops. Those details give the work a shape that can be sensed, not just described. Careful repetition builds clarity while leaving room for expression. A choice can feel natural when the timing is right.",
          "A good story can take in something unexpected without pretending it was part of the plan. That flexibility matters in performance and in everyday communication. We can keep the thread of what we're doing while making room for a new detail. A structure is handy when it helps us answer, not when it forces every moment into place. I want to leave space for a response from others.",
          "It's handy to study a model, but the work changes when we stop asking only whether it looks the same. We can ask what holds the example together: its timing, balance, focus, or connection to the audience. Understanding those connections gives us more choices. Then practice becomes a way to develop the work, not merely reproduce its surface. Audience members help complete meaning by imagining what might follow.",
          "When movement is clear, each action has enough space to be noticed. Rushing can blur the parts together, while overexplaining can slow the whole thing down. A fitting pace lets the audience follow without removing every surprise. We can shape the timing so that details remain distinct and the overall expression still feels alive. A gesture can feel fresh again as its context keeps changing.",
          "I don't need to reach every person in the room with the same words. It may be enough to speak clearly to one particular listener and let the rest decide what they hear. If the idea reaches more people, that's great. If it doesn't, I can still value the honest connection I tried to make. A performance can reach one person and still matter to many.",
          "Before I start speaking, I can look across the room from left to right. That quick glance gives me a sense of the people and the space I'm in. I don't have to search for a perfect reaction. I can arrive, notice the room, and begin with my attention outside my own head. A brief glance across the room helps me meet the audience.",
          "A performance changes when an audience is there, but that doesn't mean its quality belongs entirely to them. I want to find a steadier center in my own body, like the unity practiced in aikido. Then I can meet the room without depending on every person to react in a particular way. A small surprise keeps a familiar story from feeling fully predictable.",
          "A familiar story can be comfortable to hear because we can guess its direction. Still, one small surprise keeps us interested. If every turn is obvious, the story feels flat; if each turn is impossible to follow, we lose the thread. A good performance lets us recognize the pattern and enjoy a slight change. A pause gives listeners time to make the moment their own.",
          "When I improvise for a laugh, I can start paying too much attention to whether the audience approves. If the laughter becomes a guaranteed result I chase every time, the performance may lose its life. I want to stay present with the story and accept the response that happens, rather than forcing one. I can prepare carefully and still respond to what happens now.",
          "Empathy can help an audience make room for an unfamiliar idea. If I can sense what matters to the person expressing it, I may be more willing to listen. A performance doesn't have to explain everything before it can connect. The feeling of being met can make a new way of seeing worth considering. Laughter feels alive when I don't try to force a response.",
          "A pause can say something that extra words would only cover up. It gives the audience time to picture what has happened and decide what it means. I don't have to fill every quiet second because I'm afraid of losing them. Silence can be part of the rhythm, with its own kind of movement. A shared rhythm can carry meaning beyond the spoken words alone.",
          "A small mistake during a performance doesn't have to end the moment. I can notice it and keep going, letting the next line grow from what actually happened. That may feel more alive than trying to return to a perfect plan. Sometimes the audience can follow a human response better than a flawless routine. A mistake may open a path I could not have planned.",
          "A story can be understood without being explained down to its last detail. Some room for interpretation lets each listener bring their own experience. I can make the main idea clear and leave smaller questions open. That balance respects the audience's attention and gives the performance somewhere to live after it ends. Clear timing lets each gesture arrive without crowding the next one.",
          "If I learn to get a laugh at exactly the same point every time, I might stop being curious about the scene. Repeatable timing can be useful, but it doesn't have to become the only measure of success. I want to keep responding to the moment, even when I know what usually works. An honest detail can mean more than a polished explanation alone.",
          "The energy of a performance can feel like a current moving through the room. In aikido, people sometimes talk about the flow of ki; that image helps me think about attention, timing, and response. I can follow what is happening without controlling every detail. The audience and performer are both part of that shared moment. The audience helps complete a story by imagining what happens next.",
          "A new form of expression may seem strange at first. I can decide not to dismiss it just because I don't understand it on the first look. If I stay curious, I may find a detail that connects with something I already know. A little patience can turn an unfamiliar idea into an invitation. I can leave space for feeling instead of naming everything immediately.",
          "A performer can practice the same piece many times and still stay open to the room. Preparation gives the body a familiar path, while attention lets it respond to what changes. I don't have to choose between planning and being present. I can know the work well enough to notice the people in front of me. Practice builds freedom when it helps me stay present and flexible.",
          "When I focus only on getting a strong reaction, I may rush the parts that need time. I can give a gesture, image, or phrase room to land. The audience may not respond right away, but that doesn't mean nothing happened. I want to trust the pace of the work instead of demanding instant proof. A familiar form can hold a new idea with care today.",
          "A performance can reach one person in a quiet way that isn't visible from the stage. I may never know exactly what they carried home. That uncertainty is part of sharing work with others. I can focus on offering something honestly and let each listener decide what it means in their own life. Expression grows when attention moves freely between people and the work."
      ],
      "社会と人との関係": [
          "A conversation is something people make together. Each person brings words, attention, pauses, and expectations, then adjusts to what comes back. Meaning doesn't sit in one speaker's head and travel unchanged. It grows between people as they answer. That's why listening isn't a break from communication; it's one of the things that creates it. We create an atmosphere through small responses to one another.",
          "Trust always leaves room for uncertainty. We can't control every future result or guarantee that another person will answer as hoped. Trust means choosing to act while accepting that risk as part of the situation. That can make our options wider, not narrower, because we no longer need perfect certainty before taking any step. Trust includes accepting that another person remains outside my control.",
          "Responsibility asks us to understand ourselves well enough to answer for a choice. It also matters that we could choose otherwise; responsibility is real because refusal remains possible. This is not a reason to blame people for every condition around them. It's a reminder that ethical action involves both the limits we face and the choices still open to us.",
          "Face to face, people share more than information. Breath, timing, posture, and the mood of a room all affect what can be said and heard. Some of this happens without deliberate thought. That richness is easy to miss when we judge communication only by its efficiency. Human contact includes the unexpected details that make an exchange feel alive. Listening can make a hard moment feel much less pressured.",
          "Tools shape how people take part in society. Some let us act, make things, and learn more independently; others organize our behavior and quietly decide what counts as normal. The difference isn't only technical. It affects who has choices and who must follow a system. Asking how a tool is structured can reveal the relationships it creates. A community stays alive when people adapt its old routines.",
          "Social expectations can enter daily life through small routines and standards. Over time, people may begin to manage themselves according to rules that once came from outside. Noticing this doesn't mean every rule is harmful. It gives us a chance to ask who benefits, what is being limited, and whether another way of doing things could make room for more people.",
          "No one communicates from a completely separate world. Our words rely on shared habits, and those habits can change when people use them differently together. Language isn't just a private possession; it's also part of the social space we build. Each exchange can repeat an old pattern or make a small adjustment to it. The way a place is arranged can shape everyone's choices.",
          "When another person is tense, matching that tension may seem natural. But a calm response can sometimes give the interaction more room. This isn't about fixing the other person or pretending everything is fine. It's about choosing what we add to the moment. A ease in one body can change what feels possible between two people. Asking one honest question can change what a group expects.",
          "People often want to explain another person's actions with a simple idea of free choice. Real decisions are also shaped by history, habit, health, and circumstances that may not be visible. Recognizing those influences doesn't remove all responsibility. It can make our judgments less quick and help us answer to people as more than a single action. Shared stories can connect people without making them all alike.",
          "Education isn't simply reaching a fixed destination or proving that a person has a certain ability. It can change the ways learners see and participate in the world. That change may depend on teachers, tools, peers, and time outside class. Looking only for an individual result can hide the relationships that made learning possible. Quiet company matters even when nobody has much to say.",
          "People need not answer every expectation placed on them. Communities are held together by shared practices, but those practices can become demanding when no one is allowed to question them. We can take part without surrendering every boundary. A healthy connection leaves room for response, refusal, and change on both sides. People learn values by noticing how we act around them.",
          "The atmosphere of a group can influence how people speak and move. It's not always captured by a formal rule or a list of outcomes. People spot tone, timing, and what seems welcome in the room. Paying attention to that shared feeling can help us understand why an interaction works, even when nobody has explained it aloud. An impression can change when I learn the fuller story.",
          "Human relationships can't be reduced to exchanging handy information. People may understand each other through rhythm, gesture, and a sense of when to speak or wait. These details aren't noise around the real message; they help make the message possible. A good conversation leaves space for both the words and the living people who use them. People make choices within conditions they did not choose themselves.",
          "A society can train people to fit its systems so smoothly that the arrangement starts to feel natural. It helps to spot how routines and tools guide behavior, especially when they appear neutral. We can then ask whether the system supports people's lives or mainly makes them easier to manage. That question is part of taking social life seriously. Sharing space affects who feels able to speak up today.",
          "Cooperation isn't the same as agreement on everything. People can work together while bringing different needs and interpretations into the same space. The key part is being able to answer, adjust, and stay in relation without forcing one view to erase the others. Shared meaning often comes from that ongoing work rather than from a perfect consensus. Small acts of attention can make a place feel welcoming.",
          "Empathy can make another person's idea feel worth hearing. I don't have to agree with every point to recognize the effort and experience behind it. When someone feels understood, their expression may become easier to receive. Listening with empathy helps me stay open long enough to find out what the new idea is really offering. Listening without pressure gives people room to answer honestly and freely.",
          "Trying to make someone change can damage the relationship, even when I think my goal is helpful. I may become controlling and stop hearing what they want. Instead, I can explain my view, ask a real question, and leave space for their decision. A conversation works better when both people still have a choice. Empathy helps unfamiliar ideas feel worth considering before we agree, too.",
          "People often respond to negative information about themselves only when things become serious. That means a warning or criticism by itself may not change anyone's behavior. I can share concerns with care, but I shouldn't assume that hearing the truth automatically leads to action. Change also depends on what the person is ready and able to do. People often need safety before difficult information can change anything meaningful.",
          "When we try to fix the person in front of us, we can become tense and push too hard. Maybe a better first step is to notice what the situation is making difficult. We can offer support without taking over. A helpful relationship lets someone act for themselves instead of turning care into pressure. A gentle question can make more room than a quick judgment.",
          "Our choices are shaped by the places and routines around us. If I want to act according to my values, I can make that action easier to start. Invite a friend for a walk, keep a book nearby, or set aside time to listen. The environment can support a relationship before anyone has to ask for change. We can support each other without deciding what someone must do.",
          "People move toward what feels easy, and a community can make some choices easier than others. That gives us a reason to notice how a workplace, class, or family routine is set up. We don't have to blame one person for every result. Sometimes changing the shared conditions is a more caring response. Small acts of attention shape the atmosphere we share each day.",
          "A button that handles everything for us may sound convenient. But if every choice is made automatically, we might lose chances to decide what matters and learn from the result. The question isn't whether convenience is bad. It's whether the systems around us leave room for judgment, responsibility, and real connection. Different interpretations can live together without ending the conversation right away.",
          "A person's quietness doesn't tell me everything about what they think. They may be tired, unsure, or simply taking time to listen. I can avoid filling in the silence with my own story. Asking gently and giving them space may lead to a more honest conversation than guessing what they need. A system feels fairer when people can question its rules today.",
          "We can share a space without agreeing on every meaning. Two people may hear the same words differently because their experiences are different. Instead of rushing to correct one another, we can ask what the phrase meant to each person. That question turns disagreement into a chance to understand how we arrived there. We make relationships through the choices we repeat with one another.",
          "Good intentions don't guarantee that another person will feel helped. I can check whether my support is welcome instead of assuming I know best. Their answer may be different from what I expected, and I can respect that. Care includes paying attention to the other person's wishes, not only to my own desire to help. Automation works best when people can still choose for themselves freely.",
          "A relationship grows through ordinary moments as well as big conversations. A short message, a shared meal, or simply showing up can matter. I don't have to make every interaction profound. Small acts of attention can tell someone they are not alone, and those habits can create trust over time. A person is always larger than one habit or difficult moment.",
          "People may seem difficult when we only see one part of their situation. Learning more can change my first impression, even if it doesn't make every disagreement disappear. I can stay curious about the pressures around someone while still keeping my own boundaries. Understanding a person doesn't require pretending every action is okay. Shared spaces affect who feels welcome enough to speak freely there.",
          "When a group expects everyone to behave in the same way, some people may have to hide important parts of themselves. Shared rules can help a community, but they should leave space for difference and feedback. I want to notice who feels welcome, who stays quiet, and what the group could change. Trust grows when each person can answer, refuse, and change safely.",
          "If someone doesn't respond to my advice, I can resist repeating it more loudly. They may need time, different support, or the freedom to decide for themselves. I can keep the door open without pushing them through it. Being available can be more useful than trying to control when another person changes. A quiet response can help a tense conversation find its pace.",
          "A person's idea can be hard to understand at first and still deserve a fair hearing. I can ask what problem they are trying to solve or what experience led them there. That doesn't promise agreement. It gives us a better chance to respond to the actual idea, rather than to my first reaction. Understanding grows when we stay curious about what we cannot see."
      ]
  };

  const topicSpeechHistory = new Map();

  function renderEnglish(text) {
    const fragment = document.createDocumentFragment();
    const parts = text.match(/[A-Za-z]+(?:['’][A-Za-z]+)*|[^A-Za-z]+/g) || [];
    for (const part of parts) {
      if (/^[A-Za-z]/.test(part) && !functionWords.has(part.toLowerCase())) {
        const word = document.createElement('span');
        word.className = 'content-word';
        word.textContent = part;
        fragment.append(word);
      } else {
        fragment.append(document.createTextNode(part));
      }
    }
    ui.en.replaceChildren(fragment);
  }

  function shuffled(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]]; }
    return copy;
  }
  function shuffledAfter(list, previousId) {
    const queue = shuffled(list);
    if (queue.length > 1 && queue[0].id === previousId) {
      const swapIndex = queue.findIndex((item, index) => index > 0 && item.id !== previousId);
      if (swapIndex > 0) [queue[0], queue[swapIndex]] = [queue[swapIndex], queue[0]];
    }
    return queue;
  }
  function topicItems() { return items.filter(item => item.topic === ui.topic.value); }
  function updatePreviousButton() {
    const historyMatchesCurrent = randomHistory[randomHistoryPos]?.id === current?.id;
    ui.previous.disabled = series?.type === 'model' || series?.type === 'shuffled' || series?.type === 'ordered' || series?.type === 'numbered' || series?.type === 'topic'
      ? series.pos <= 1
      : !historyMatchesCurrent || randomHistoryPos <= 0;
  }
  function updateOrderedNextButton() {
    if (series?.type === 'numbered' || series?.type === 'shuffled') { ui.orderedNext.disabled = series.pos >= series.queue.length; return; }
    const index = sourceOrderedItems.findIndex(item => item.id === current?.id);
    ui.orderedNext.disabled = index < 0 || index >= sourceOrderedItems.length - 1;
  }
  function stepNavigation() {
    const inSeriesQueue = series?.type === 'shuffled' || series?.type === 'ordered' || series?.type === 'numbered';
    const queue = inSeriesQueue ? series.queue : sourceOrderedItems;
    return { queue, index: queue.findIndex(item => item.id === current?.id), inSeriesQueue };
  }
  function updateStepButtons() {
    const { index, queue } = stepNavigation();
    ui.previousTen.disabled = index < 10;
    ui.nextTen.disabled = index < 0 || index + 10 >= queue.length;
    ui.previousFifty.disabled = index < 50;
    ui.nextFifty.disabled = index < 0 || index + 50 >= queue.length;
  }
  function updateSeriesStatus() {
    if (!series) return;
    const repeatLabel = series.repeatCount > 1 ? `（各格言を${series.repeatCount}回）` : '';
    const readPosition = series.repeatCount > 1 ? ` · ${series.currentReadCount}/${series.repeatCount}回目` : '';
    const position = `${series.pos} / ${series.queue.length}`;
    const label = { random: 'ランダム', shuffled: 'ランダム', ordered: '順番', numbered: '番号順', topic: 'トピック' }[series.type] || '連続';
    ui.seriesStatus.textContent = series.type === 'model'
      ? `モデル音声を連続再生中${repeatLabel} · ${position}${readPosition}`
      : `${label}連続再生${repeatLabel} · ${position}${readPosition}`;
  }
  function rememberRandom(item) {
    if (!item) return;
    if (randomHistoryPos < randomHistory.length - 1) randomHistory = randomHistory.slice(0, randomHistoryPos + 1);
    if (randomHistory.at(-1)?.id !== item.id) randomHistory.push(item);
    randomHistoryPos = randomHistory.length - 1;
    updatePreviousButton();
  }
  function renderItem(item) {
    if (!item) return;
    current = item;
    ui.number.textContent = `NO. ${String(item.id).padStart(3, '0')}`;
    ui.topicLabel.textContent = item.topicLabel || item.topic;
    ui.source.textContent = Number.isFinite(sourceOrderOf(item)) ? `出典画像 ${item.sourceImage} / ${maxSourceImage}（ZIP内のファイル名順）` : '出典画像なし';
    renderEnglish(item.en);
    ui.enJa.textContent = item.ja;
    ui.modeLabel.textContent = mode === 'topic' ? 'TOPIC PRACTICE' : 'RANDOM PRACTICE';
    renderCurrentRecords();
    updatePreviousButton();
    updateOrderedNextButton();
    updateStepButtons();
  }
  function updatePauseButton() {
    const canToggle = quotePlaybackActive && quoteAudio && !quoteAudio.ended;
    ui.pause.disabled = !canToggle;
    ui.pause.textContent = canToggle && quoteAudio.paused ? '再開' : '一時停止';
  }
  function stopTopicSpeech(message = '') {
    topicSpeechVersion++;
    if (topicSpeechAudio) {
      topicSpeechAudio.onended = null;
      topicSpeechAudio.onerror = null;
      topicSpeechAudio.onplaying = null;
      topicSpeechAudio.pause();
      topicSpeechAudio.currentTime = 0;
      topicSpeechAudio = null;
    }
    topicSpeechActive = false;
    ui.topicSpeechPlay.textContent = 'スピーチ音声を再生';
    if (message) ui.topicSpeechStatus.textContent = message;
  }
  function stopTopicSpeechBatch(message = '') {
    const wasActive = topicSpeechBatchActive;
    topicSpeechBatchVersion++;
    topicSpeechBatchActive = false;
    if (topicSpeechBatchAudio) {
      const audio = topicSpeechBatchAudio;
      topicSpeechBatchAudio = null;
      audio.onended = null;
      audio.onerror = null;
      audio.onplaying = null;
      audio.pause();
      try { audio.currentTime = 0; } catch { /* The media may not be ready yet. */ }
      audio.removeAttribute('src');
      audio.load();
    }
    ui.topicSpeechBatchPlay.textContent = '全テーマをランダムに3回ずつ再生';
    if (message && wasActive) ui.topicSpeechBatchStatus.textContent = message;
  }
  function loadTopicSpeechManifest() {
    if (!topicSpeechManifestPromise) {
      topicSpeechManifestPromise = fetch('./audio/topic-speeches/manifest.json', { cache: 'no-cache' })
        .then(response => { if (!response.ok) throw new Error(`音声一覧 HTTP ${response.status}`); return response.json(); })
        .then(manifest => {
          topicSpeechAssetsById = new Map((manifest.assets || []).map(asset => [asset.id, asset]));
          return manifest;
        })
        .catch(error => { topicSpeechManifestPromise = null; throw error; });
    }
    return topicSpeechManifestPromise;
  }
  function renderTopicSpeech(topic) {
    stopTopicSpeechBatch('一括再生を停止しました。');
    stopTopicSpeech();
    const speech = topicSpeechSets[topic] ? generateTopicSpeech(topic) : '';
    ui.topicSpeechCard.hidden = !speech;
    ui.topicSpeechTitle.textContent = topic || '';
    ui.topicSpeechText.textContent = speech || '';
    const library = topicSpeechSets[topic] || [];
    const speechIndex = speech ? library.indexOf(speech) : -1;
    ui.topicSpeechIndex.textContent = speechIndex >= 0 ? `${speechIndex + 1}/${library.length}` : '';
    ui.topicSpeechIndex.setAttribute('aria-label', speechIndex >= 0 ? `スピーチ ${speechIndex + 1}/${library.length}` : '');
    ui.topicSpeechWordCount.textContent = speech ? `${speech.trim().split(/\s+/).length} words · CEFR B2` : '';
    ui.topicSpeechStatus.textContent = '';
    ui.topicSpeechButtons.querySelectorAll('[data-speech-topic]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.speechTopic === topic));
    });
  }
  function generateTopicSpeech(topic) {
    const library = topicSpeechSets[topic];
    if (!library) return '';
    let deck = topicSpeechHistory.get(topic);
    if (!deck || deck.remaining.length === 0) {
      const remaining = shuffled(library);
      if (deck?.last && remaining.length > 1 && remaining[0] === deck.last) {
        [remaining[0], remaining[1]] = [remaining[1], remaining[0]];
      }
      deck = { remaining, last: deck?.last || null };
      topicSpeechHistory.set(topic, deck);
    }
    const speech = deck.remaining.shift();
    deck.last = speech;
    const wordCount = speech.trim().split(/\s+/).length;
    if (wordCount < 60 || wordCount > 70) throw new Error(`Topic speech must be 60–70 words; received ${wordCount}.`);
    return speech;
  }
  async function playTopicSpeech() {
    stopTopicSpeechBatch('一括再生を停止しました。');
    if (topicSpeechActive) { stopTopicSpeech('読み上げを停止しました。'); return; }
    const text = ui.topicSpeechText.textContent.trim();
    if (!text) return;
    const topic = ui.topicSpeechTitle.textContent;
    const speechIndex = topicSpeechSets[topic]?.indexOf(text) ?? -1;
    const slug = topicSpeechSlugs[topic];
    if (!slug || speechIndex < 0) {
      ui.topicSpeechStatus.textContent = 'この英文に対応する音声が見つかりません。';
      return;
    }
    stopSeries();
    const version = ++topicSpeechVersion;
    topicSpeechActive = true;
    ui.topicSpeechPlay.textContent = '音声を停止';
    ui.topicSpeechStatus.textContent = '事前生成したスピーチ音声を読み込んでいます…';
    try {
      const manifest = await loadTopicSpeechManifest();
      if (version !== topicSpeechVersion) return;
      const audioAsset = (manifest.assets || []).find(asset => asset.id === `${slug}-${String(speechIndex + 1).padStart(2, '0')}`);
      if (!audioAsset) throw new Error('対応する音声ファイルがありません。');
      const audio = new Audio(`./audio/topic-speeches/${encodeURIComponent(audioAsset.file)}?v=${audioAsset.revision}`);
      topicSpeechAudio = audio;
      audio.loop = true;
      audio.onplaying = () => { if (version === topicSpeechVersion) ui.topicSpeechStatus.textContent = '英語スピーチを再生しています…'; };
      audio.onended = () => {
        if (version !== topicSpeechVersion || !topicSpeechActive) return;
        audio.currentTime = 0;
        audio.play().catch(error => {
          if (version !== topicSpeechVersion || !topicSpeechActive) return;
          topicSpeechActive = false;
          topicSpeechAudio = null;
          ui.topicSpeechPlay.textContent = 'スピーチ音声を再生';
          ui.topicSpeechStatus.textContent = 'スピーチ音声の再生を続けられませんでした。';
          console.error('Topic speech audio loop failed:', error.message);
        });
      };
      audio.onerror = () => {
        if (version !== topicSpeechVersion) return;
        topicSpeechActive = false;
        topicSpeechAudio = null;
        ui.topicSpeechPlay.textContent = 'スピーチ音声を再生';
        ui.topicSpeechStatus.textContent = 'スピーチ音声を読み込めませんでした。';
      };
      await audio.play();
    } catch (error) {
      if (version !== topicSpeechVersion) return;
      topicSpeechActive = false;
      topicSpeechAudio = null;
      ui.topicSpeechPlay.textContent = 'スピーチ音声を再生';
      ui.topicSpeechStatus.textContent = 'スピーチ音声を再生できませんでした。通信状況を確認してください。';
      console.error('Topic speech audio playback failed:', error.message);
    }
  }
  function playTopicSpeechBatch() {
    if (topicSpeechBatchActive) { stopTopicSpeechBatch('一括再生を停止しました。'); return; }
    stopSeries();
    stopTopicSpeech();
    const version = ++topicSpeechBatchVersion;
    topicSpeechBatchActive = true;
    ui.topicSpeechBatchPlay.textContent = '一括再生を停止';
    const speeches = [];
    Object.entries(topicSpeechSets).forEach(([topic, library]) => {
      const slug = topicSpeechSlugs[topic];
      if (!slug) return;
      library.forEach((text, index) => speeches.push({ topic, index, slug }));
    });
    if (speeches.length !== 180) {
      topicSpeechBatchActive = false;
      ui.topicSpeechBatchPlay.textContent = '全テーマをランダムに3回ずつ再生';
      ui.topicSpeechBatchStatus.textContent = `一括再生を開始できません（英文数: ${speeches.length}件）。`;
      return;
    }
    const queue = shuffled(speeches).flatMap(speech => [0, 1, 2].map(repetition => ({ speech, repetition })));
    const audio = new Audio();
    topicSpeechBatchAudio = audio;
    let currentFile = '';
    let currentIndex = 0;
    const isCurrent = () => version === topicSpeechBatchVersion && topicSpeechBatchActive && topicSpeechBatchAudio === audio;
    const releaseAudio = () => {
      audio.onended = null;
      audio.onerror = null;
      audio.onplaying = null;
      if (topicSpeechBatchAudio === audio) topicSpeechBatchAudio = null;
      audio.pause();
      try { audio.currentTime = 0; } catch { /* The media may not be ready yet. */ }
      audio.removeAttribute('src');
      audio.load();
    };
    const finish = () => {
      if (!isCurrent()) return;
      topicSpeechBatchActive = false;
      releaseAudio();
      ui.topicSpeechBatchPlay.textContent = '全テーマをランダムに3回ずつ再生';
      ui.topicSpeechBatchStatus.textContent = '全180英文を各3回再生しました（合計540回）。';
    };
    const fail = error => {
      if (!isCurrent()) return;
      const reason = error?.name || error?.message || '再生エラー';
      topicSpeechBatchActive = false;
      releaseAudio();
      ui.topicSpeechBatchPlay.textContent = '全テーマをランダムに3回ずつ再生';
      ui.topicSpeechBatchStatus.textContent = `一括再生を停止しました（${currentFile}・${reason}）。ボタンを押して再試行してください。`;
      console.error('Topic speech batch playback failed:', { file: currentFile, error });
    };
    const playItem = index => {
      if (!isCurrent()) return;
      if (index >= queue.length) { finish(); return; }
      currentIndex = index;
      const { speech, repetition } = queue[index];
      const id = `${speech.slug}-${String(speech.index + 1).padStart(2, '0')}`;
      const asset = topicSpeechAssetsById.get(id);
      currentFile = asset?.file || `${id}.mp3`;
      ui.topicSpeechBatchStatus.textContent = `${index + 1}/540 · ${speech.topic} ${speech.index + 1}/30（${repetition + 1}/3回目）`;
      const revision = asset?.revision ? `?v=${encodeURIComponent(asset.revision)}` : '';
      audio.src = `./audio/topic-speeches/${encodeURIComponent(currentFile)}${revision}`;
      try {
        const playback = audio.play();
        if (playback && typeof playback.catch === 'function') playback.catch(fail);
      } catch (error) {
        fail(error);
      }
    };
    audio.onended = () => { if (isCurrent()) playItem(currentIndex + 1); };
    audio.onerror = () => {
      const code = audio.error?.code;
      fail(new Error(code ? `MediaError ${code}` : '音声ファイルを読み込めません'));
    };
    playItem(0);
  }
  function stopSpeech() {
    speechVersion++;
    quotePlaybackActive = false;
    if (!quoteAudio) { updatePauseButton(); return; }
    quoteAudio.onended = null;
    quoteAudio.onerror = null;
    quoteAudio.onplaying = null;
    quoteAudio.onpause = null;
    quoteAudio.pause();
    try { quoteAudio.currentTime = 0; } catch { /* The audio may not be ready yet. */ }
    updatePauseButton();
  }
  async function speakCurrent(onEnd) {
    stopTopicSpeechBatch('一括再生を停止しました。');
    stopTopicSpeech();
    if (!current) return;
    stopSpeech();
    const version = speechVersion;
    const revisions = await audioRevisionsPromise;
    if (version !== speechVersion) return;
    const audio = quoteAudio ||= new Audio();
    const audioId = audioIdOf(current);
    const revision = revisions[audioId];
    audio.src = `./audio/q${String(audioId).padStart(3, '0')}.mp3${revision ? `?v=${revision}` : ''}`;
    audio.playbackRate = modelPlaybackRate;
    audio.onplaying = () => {
      if (version !== speechVersion) return;
      quotePlaybackActive = true;
      updatePauseButton();
    };
    audio.onpause = () => {
      if (version === speechVersion) updatePauseButton();
    };
    audio.onended = () => {
      if (version !== speechVersion) return;
      quotePlaybackActive = false;
      updatePauseButton();
      ui.speechStatus.textContent = 'Gemini音声の再生が終わりました。';
      onEnd?.();
    };
    const fail = () => {
      if (version !== speechVersion) return;
      quotePlaybackActive = false;
      updatePauseButton();
      if (series || trioPlayback) stopSeries();
      ui.speechStatus.textContent = 'Gemini音声を再生できませんでした。通信状態をご確認ください。';
    };
    audio.onerror = fail;
    ui.speechStatus.textContent = 'Gemini音声を再生中…';
    audio.play().catch(fail);
  }
  function chooseRandom(list = items) { if (!list.length) return null; return list[Math.floor(Math.random() * list.length)]; }
  function startSeries(type, list, repeatCountOverride = null) {
    if (!list.length) { ui.speechStatus.textContent = 'このモードに再生できる一文がありません。'; return; }
    const repeatCount = repeatCountOverride ?? (ui.repeatTwice.checked ? 2 : 1);
    if (type === 'model') {
      const pool = [...new Map(list.map(item => [item.id, item])).values()];
      if (pool.length < 2) { ui.speechStatus.textContent = '別の一文がないため、連続再生できません。'; return; }
      stopSeries();
      const first = pool.find(item => item.id === current?.id);
      const queue = first ? [first, ...shuffled(pool.filter(item => item.id !== first.id))] : shuffled(pool);
      series = { type, pool, queue, pos: 0, repeatCount, currentItemId: null, currentReadCount: 0 };
      ui.series.hidden = false;
      advanceSeries();
      return;
    }
    stopSeries();
    const queue = type === 'random' ? shuffledAfter(list, current?.id) : type === 'shuffled' ? shuffled(list) : [...list];
    series = { type, queue, pos: 0, repeatCount, currentItemId: null, currentReadCount: 0 };
    ui.series.hidden = false;
    advanceSeries();
  }
  function scheduleNext(activeSeries) {
    if (series !== activeSeries) return;
    seriesTimer = window.setTimeout(() => {
      seriesTimer = null;
      if (series === activeSeries) advanceSeries();
    }, 550);
  }
  function advanceSeries(forceNext = false) {
    if (!series) return;
    window.clearTimeout(seriesTimer);
    seriesTimer = null;
    if (!forceNext && series.currentItemId === current?.id && series.currentReadCount < series.repeatCount) {
      series.currentReadCount++;
      updateSeriesStatus();
      const activeSeries = series;
      speakCurrent(() => scheduleNext(activeSeries));
      return;
    }
    if (series.type === 'random' && randomHistoryPos < randomHistory.length - 1) {
      current = randomHistory[++randomHistoryPos];
    } else {
      if (series.pos >= series.queue.length) {
        if (series.type === 'random') { series.queue = shuffledAfter(items, current?.id); series.pos = 0; }
        else if (series.type === 'model') { series.queue = shuffledAfter(series.pool, current?.id); series.pos = 0; }
        else {
          const completedType = series.type;
          stopSeries();
          if (completedType === 'shuffled') ui.speechStatus.textContent = '全格言のランダム再生が終わりました。';
          else { ui.orderedNext.disabled = true; ui.speechStatus.textContent = '最後の格言まで再生しました。'; }
          return;
        }
      }
      current = series.queue[series.pos++];
      if (series.type === 'random') rememberRandom(current);
    }
    series.currentItemId = current.id;
    series.currentReadCount = 1;
    renderItem(current);
    updateSeriesStatus();
    const activeSeries = series;
    speakCurrent(() => scheduleNext(activeSeries));
  }
  function stopSeries() {
    window.clearTimeout(seriesTimer);
    seriesTimer = null;
    stopSpeech();
    stopTopicSpeech();
    stopTopicSpeechBatch('一括再生を停止しました。');
    series = null;
    trioPlayback = null;
    stopRecordPlayback();
    ui.series.hidden = true;
    ui.speechStatus.textContent = '';
    updatePreviousButton();
    updateOrderedNextButton();
    updateRecordTrioButton();
  }
  function randomOne() { stopSeries(); const next = chooseRandom(mode === 'topic' ? topicItems() : items); if (next) { rememberRandom(current); rememberRandom(next); renderItem(next); } }
  function nextInSourceOrder() {
    if (series?.type === 'shuffled' || series?.type === 'ordered' || series?.type === 'numbered') { advanceSeries(true); return; }
    const index = sourceOrderedItems.findIndex(item => item.id === current?.id);
    const next = sourceOrderedItems[index + 1];
    if (!next) return;
    stopSeries();
    rememberRandom(current);
    rememberRandom(next);
    renderItem(next);
  }
  function moveBy(direction, distance) {
    const { queue, index, inSeriesQueue } = stepNavigation();
    if (index < 0) return;
    const targetIndex = index + direction * distance;
    if (targetIndex < 0 || targetIndex >= queue.length) return;
    const target = queue[targetIndex];
    if (inSeriesQueue) {
      const activeSeries = series;
      window.clearTimeout(seriesTimer);
      seriesTimer = null;
      stopSpeech();
      current = target;
      activeSeries.pos = targetIndex + 1;
      activeSeries.currentItemId = current.id;
      activeSeries.currentReadCount = 1;
      renderItem(current);
      updateSeriesStatus();
      speakCurrent(() => scheduleNext(activeSeries));
      return;
    }
    stopSeries();
    rememberRandom(current);
    rememberRandom(target);
    renderItem(target);
  }
  function previousRandom() {
    if (recordPlaybackRun || trioPlayback) stopSeries();
    if (series?.type === 'model' || series?.type === 'shuffled' || series?.type === 'ordered' || series?.type === 'numbered' || series?.type === 'topic') {
      if (series.pos <= 1) return;
      const activeSeries = series;
      window.clearTimeout(seriesTimer);
      seriesTimer = null;
      stopSpeech();
      series.pos--;
      current = series.queue[series.pos - 1];
      series.currentItemId = current.id;
      series.currentReadCount = 1;
      renderItem(current);
      updateSeriesStatus();
      speakCurrent(() => scheduleNext(activeSeries));
      return;
    }
    if (randomHistoryPos <= 0 || randomHistory[randomHistoryPos]?.id !== current?.id) return;
    const activeSeries = series?.type === 'random' ? series : null;
    if (activeSeries) { window.clearTimeout(seriesTimer); seriesTimer = null; stopSpeech(); }
    randomHistoryPos--;
    const previousItem = randomHistory[randomHistoryPos];
    if (activeSeries) { activeSeries.currentItemId = previousItem.id; activeSeries.currentReadCount = 1; }
    renderItem(previousItem);
    if (activeSeries) speakCurrent(() => scheduleNext(activeSeries));
    else speakCurrent();
  }
  function setMode(nextMode, selectedItem = null) {
    stopSeries(); stopTopicSpeech(); mode = nextMode;
    ui.tabs.forEach(tab => { const active = tab.dataset.mode === mode; tab.classList.toggle('active', active); tab.setAttribute('aria-selected', String(active)); });
    ui.picker.hidden = mode !== 'topic';
    ui.randomPicker.hidden = mode !== 'random';
    if (mode === 'random') { if (selectedItem) { rememberRandom(selectedItem); renderItem(selectedItem); } else randomOne(); ui.modeLabel.textContent = 'RANDOM PRACTICE'; }
    else { const list = topicItems(); const selected = chooseRandom(list); if (selected) { rememberRandom(selected); renderItem(selected); } updateTopicCount(); renderTopicSpeech(ui.topic.value); }
  }
  function updateTopicCount() {
    const count = topicItems().length;
    ui.topicCount.textContent = `${count}件の一文`;
    ui.topicPlay.disabled = count < 1;
  }

  function renderLibrary(query = '') {
    const terms = query.trim().toLocaleLowerCase('ja').split(/\s+/).filter(Boolean);
    const matched = sourceOrderedItems.filter(item => {
      const searchable = [item.id, String(item.id).padStart(3, '0'), item.topic, item.topicLabel, item.ja, item.en, item.sourceImage].join(' ').toLocaleLowerCase('ja');
      return terms.every(term => searchable.includes(term));
    });
    const fragment = document.createDocumentFragment();
    for (const item of matched) {
      const row = document.createElement('li');
      row.className = 'library-row';
      const button = document.createElement('button');
      button.className = 'library-entry';
      button.type = 'button';
      const meta = document.createElement('span');
      meta.className = 'library-entry-meta';
      const number = document.createElement('span');
      number.className = 'library-entry-number';
      number.textContent = `NO. ${String(item.id).padStart(3, '0')}`;
      const topic = document.createElement('span');
      topic.className = 'library-entry-topic';
      topic.textContent = item.topicLabel || item.topic || '';
      meta.append(number, topic);
      const japanese = document.createElement('span');
      japanese.className = 'library-entry-ja';
      japanese.textContent = item.ja || '';
      const english = document.createElement('span');
      english.className = 'library-entry-en';
      english.textContent = item.en || '';
      const source = document.createElement('span');
      source.className = 'library-entry-source';
      source.textContent = item.sourceImage ? `出典画像 ${item.sourceImage}` : '';
      button.append(meta, japanese, english, source);
      button.addEventListener('click', () => openLibraryItem(item));
      row.append(button);
      fragment.append(row);
    }
    ui.libraryList.replaceChildren(fragment);
    ui.libraryCount.textContent = `${sourceOrderedItems.length}件`;
    ui.libraryResultCount.textContent = terms.length ? `${matched.length} / ${sourceOrderedItems.length}件` : `${sourceOrderedItems.length}件`;
    ui.libraryEmpty.hidden = matched.length > 0;
  }

  function switchScreen(screen) {
    const showLibrary = screen === 'library';
    if (showLibrary) { stopSeries(); stopTopicSpeech(); }
    ui.practiceScreen.hidden = showLibrary;
    ui.libraryScreen.hidden = !showLibrary;
    ui.practiceScreenTab.classList.toggle('active', !showLibrary);
    ui.libraryScreenTab.classList.toggle('active', showLibrary);
    ui.practiceScreenTab.setAttribute('aria-selected', String(!showLibrary));
    ui.libraryScreenTab.setAttribute('aria-selected', String(showLibrary));
  }

  function openLibraryItem(item) {
    setMode('random', item);
    switchScreen('practice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openDb() {
    if (!('indexedDB' in window)) return Promise.reject(new Error('IndexedDB unavailable'));
    if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open('naigen-english-local', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('recordings', { keyPath: 'key' });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return dbPromise;
  }
  async function storeRecord(record) {
    const db = await openDb();
    await new Promise((resolve, reject) => { const request = db.transaction('recordings', 'readwrite').objectStore('recordings').put(record); request.onsuccess = resolve; request.onerror = () => reject(request.error); });
  }
  async function deleteRecord(key) {
    const db = await openDb();
    await new Promise((resolve, reject) => { const request = db.transaction('recordings', 'readwrite').objectStore('recordings').delete(key); request.onsuccess = resolve; request.onerror = () => reject(request.error); });
    await loadRecords();
  }
  function updateRecordControls() {
    ui.recordAll.disabled = allRecords.length === 0 || recordDeletionPending;
    ui.recordClear.disabled = allRecords.length === 0 || recordingStarting || recorder?.state === 'recording' || recordSavePending || recordDeletionPending;
    ui.recordCount.textContent = allRecords.length ? `(${allRecords.length})` : '';
    updateRecordTrioButton();
  }
  function currentRecordingRecords() {
    return current ? allRecords.filter(record => Number(record.id) === audioIdOf(current)).sort((a, b) => a.createdAt - b.createdAt) : [];
  }
  function updateRecordTrioButton() {
    if (!ui.recordTrio) return;
    const active = trioPlayback?.item.id === current?.id;
    ui.recordTrio.disabled = (!currentRecordingRecords().length && !active) || recordDeletionPending;
    ui.recordTrio.textContent = active ? '再生を停止' : 'モデル→自分→モデル';
  }
  async function loadRecords() {
    try {
      const db = await openDb();
      allRecords = await new Promise((resolve, reject) => { const request = db.transaction('recordings').objectStore('recordings').getAll(); request.onsuccess = () => resolve(request.result || []); request.onerror = () => reject(request.error); });
    } catch { allRecords = []; }
    updateRecordControls();
    renderCurrentRecords();
  }
  function stopRecordPlayback() {
    recordPlaybackRun = null;
    if (playbackAudio) {
      playbackAudio.onended = null;
      playbackAudio.onerror = null;
      playbackAudio.onplay = null;
      playbackAudio.pause();
      playbackAudio.removeAttribute('src');
      playbackAudio.load();
      playbackAudio = null;
    }
    playbackQueue.forEach(url => URL.revokeObjectURL(url));
    playbackQueue = [];
  }
  async function deleteAllRecords() {
    if (recordDeletionPending) return;
    if (recordingStarting || recorder?.state === 'recording' || recordSavePending) {
      ui.recordStatus.textContent = '録音中または保存中のため、完了してから削除してください。';
      return;
    }
    const count = allRecords.length;
    if (!count || !window.confirm(`この端末に保存された自分の録音を${count}件、すべて削除しますか？この操作は元に戻せません。`)) return;
    recordDeletionPending = true;
    updateRecordControls();
    try {
      stopSeries();
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const transaction = db.transaction('recordings', 'readwrite');
        transaction.objectStore('recordings').clear();
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error || new Error('Recording deletion failed'));
        transaction.onabort = () => reject(transaction.error || new Error('Recording deletion aborted'));
      });
      await loadRecords();
      ui.recordStatus.textContent = `自分の録音を${count}件削除しました。`;
    } catch {
      ui.recordStatus.textContent = '録音を削除できませんでした。';
    } finally {
      recordDeletionPending = false;
      updateRecordControls();
    }
  }
  function renderCurrentRecords() {
    recordObjectUrls.forEach(url => URL.revokeObjectURL(url));
    recordObjectUrls = [];
    ui.recordList.replaceChildren();
    const records = currentRecordingRecords();
    ui.recordStatus.textContent = records.length ? `この一文の録音 ${records.length}件 · この端末に保存` : 'この一文の録音はまだありません。';
    for (const record of records) {
      const row = document.createElement('div'); row.className = 'record-item';
      const time = document.createElement('span'); time.textContent = new Date(record.createdAt).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      const audio = document.createElement('audio'); audio.controls = true; audio.preload = 'none'; audio.src = URL.createObjectURL(record.blob); recordObjectUrls.push(audio.src);
      const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = '削除'; remove.setAttribute('aria-label', '録音を削除'); remove.addEventListener('click', () => deleteRecord(record.key));
      row.append(time, audio, remove); ui.recordList.append(row);
    }
    updateRecordTrioButton();
  }
  async function toggleRecording() {
    if (recordDeletionPending) return;
    if (recorder?.state === 'recording') { recorder.stop(); return; }
    if (!current) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { ui.recordStatus.textContent = 'この端末では録音に対応していません。'; return; }
    recordingStarting = true;
    updateRecordControls();
    try {
      const recordingQuoteId = current.id;
      const recordingId = audioIdOf(current);
      recordStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!current || current.id !== recordingQuoteId) {
        recordStream.getTracks().forEach(track => track.stop()); recordStream = null;
        ui.recordStatus.textContent = '文が切り替わったため、録音を開始しませんでした。';
        return;
      }
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(type => MediaRecorder.isTypeSupported(type));
      recorder = new MediaRecorder(recordStream, mime ? { mimeType: mime } : undefined);
      recordingParts = [];
      recorder.ondataavailable = event => { if (event.data.size) recordingParts.push(event.data); };
      recorder.onstop = async () => {
        recordSavePending = true;
        updateRecordControls();
        try {
          recordStream?.getTracks().forEach(track => track.stop()); recordStream = null;
          const blob = new Blob(recordingParts, { type: recorder.mimeType || 'audio/webm' });
          if (blob.size) {
            try { const createdAt = Date.now(); await storeRecord({ key: `${recordingId}-${createdAt}`, id: recordingId, blob, createdAt }); await loadRecords(); }
            catch { ui.recordStatus.textContent = '録音の保存に失敗しました。端末の空き容量をご確認ください。'; }
          }
          ui.record.textContent = '録音を開始';
        } finally {
          recordSavePending = false;
          updateRecordControls();
        }
      };
      recorder.start(); ui.record.textContent = '録音を停止'; ui.recordStatus.textContent = '録音中…';
    } catch { ui.recordStatus.textContent = 'マイクを使えません。ブラウザのマイク許可をご確認ください。'; }
    finally { recordingStarting = false; updateRecordControls(); }
  }
  function showRecordingItem(record) {
    const item = items.find(candidate => audioIdOf(candidate) === Number(record.id));
    if (!item) return;
    if (current?.id !== item.id) {
      rememberRandom(current);
      rememberRandom(item);
      renderItem(item);
    }
  }
  function finishRecordPlayback(run, message) {
    if (recordPlaybackRun !== run) return;
    if (playbackAudio) {
      playbackAudio.onended = null;
      playbackAudio.onerror = null;
      playbackAudio.onplay = null;
      playbackAudio = null;
    }
    playbackQueue.forEach(url => URL.revokeObjectURL(url));
    playbackQueue = [];
    recordPlaybackRun = null;
    ui.series.hidden = true;
    ui.speechStatus.textContent = message;
    updateRecordTrioButton();
  }
  function playRecordQueueItem(run) {
    if (recordPlaybackRun !== run) return;
    if (run.index >= run.records.length) {
      finishRecordPlayback(run, '録音の連続再生が終わりました。');
      return;
    }
    const audio = playbackAudio = new Audio(playbackQueue[run.index]);
    const record = run.records[run.index];
    const showStatus = () => {
      if (recordPlaybackRun !== run || playbackAudio !== audio) return;
      showRecordingItem(record);
      ui.series.hidden = false;
      ui.seriesStatus.textContent = `録音を連続再生 · ${run.index + 1} / ${run.records.length}`;
      ui.speechStatus.textContent = '自分の録音を再生中…';
    };
    const advance = () => {
      if (recordPlaybackRun !== run || playbackAudio !== audio) return;
      audio.onended = null;
      audio.onerror = null;
      audio.onplay = null;
      playbackAudio = null;
      run.index++;
      playRecordQueueItem(run);
    };
    audio.onplay = showStatus;
    audio.onended = advance;
    audio.onerror = advance;
    audio.play().catch(advance);
  }
  function playAllRecords() {
    if (recordPlaybackRun) {
      stopSeries();
      ui.speechStatus.textContent = '録音の連続再生を停止しました。';
      return;
    }
    const records = allRecords.slice().sort((a, b) => a.createdAt - b.createdAt);
    if (!records.length) return;
    stopSeries();
    playbackQueue = records.map(record => URL.createObjectURL(record.blob));
    recordPlaybackRun = { records, index: 0 };
    ui.series.hidden = false;
    ui.seriesStatus.textContent = `録音を連続再生 · 1 / ${records.length}`;
    playRecordQueueItem(recordPlaybackRun);
  }
  function finishTrioPlayback(run) {
    if (trioPlayback !== run) return;
    trioPlayback = null;
    ui.series.hidden = true;
    ui.speechStatus.textContent = 'モデル→自分→モデルの再生が終わりました。';
    updateRecordTrioButton();
  }
  function setTrioStage(run, stage, label) {
    if (trioPlayback !== run) return;
    run.stage = stage;
    ui.series.hidden = false;
    ui.seriesStatus.textContent = `モデル → 自分 → モデル · ${label}`;
  }
  function playTrioRecording(run) {
    if (trioPlayback !== run) return;
    setTrioStage(run, 'self', '2 / 3');
    const url = URL.createObjectURL(run.record.blob);
    playbackQueue = [url];
    const audio = playbackAudio = new Audio(url);
    audio.onended = () => {
      if (trioPlayback !== run || playbackAudio !== audio) return;
      audio.onended = null;
      audio.onerror = null;
      playbackAudio = null;
      URL.revokeObjectURL(url);
      playbackQueue = [];
      setTrioStage(run, 'model-after', '3 / 3');
      speakCurrent(() => finishTrioPlayback(run));
    };
    audio.onerror = () => {
      if (trioPlayback !== run || playbackAudio !== audio) return;
      stopSeries();
      ui.speechStatus.textContent = '自分の録音を再生できませんでした。';
    };
    audio.play().catch(() => {
      if (trioPlayback !== run || playbackAudio !== audio) return;
      stopSeries();
      ui.speechStatus.textContent = '自分の録音を再生できませんでした。';
    });
  }
  function playModelSelfModel() {
    if (!current) return;
    if (trioPlayback?.item.id === current.id) {
      stopSeries();
      ui.speechStatus.textContent = 'モデル→自分→モデルの再生を停止しました。';
      return;
    }
    const record = currentRecordingRecords().at(-1);
    if (!record) return;
    stopSeries();
    const run = { item: current, record, stage: 'model-before' };
    trioPlayback = run;
    updateRecordTrioButton();
    setTrioStage(run, 'model-before', '1 / 3');
    speakCurrent(() => playTrioRecording(run));
  }

  ui.tabs.forEach(tab => tab.addEventListener('click', () => setMode(tab.dataset.mode)));
  ui.practiceScreenTab.addEventListener('click', () => switchScreen('practice'));
  ui.libraryScreenTab.addEventListener('click', () => switchScreen('library'));
  ui.librarySearch.addEventListener('input', () => renderLibrary(ui.librarySearch.value));
  ui.randomPlay.addEventListener('click', () => startSeries('random', items));
  ui.orderedPlay.addEventListener('click', () => startSeries('ordered', sourceOrderedItems));
  ui.numberedPlay.forEach(button => button.addEventListener('click', () => startSeries('numbered', orderedItems.filter(item => Number(item.id) >= Number(button.dataset.startNumber)))));
  ui.topic.addEventListener('change', () => { stopSeries(); updateTopicCount(); renderTopicSpeech(ui.topic.value); if (mode === 'topic') { const selected = chooseRandom(topicItems()); if (selected) { rememberRandom(selected); renderItem(selected); } } });
  ui.topicSpeechGenerate.addEventListener('click', () => renderTopicSpeech(ui.topicSpeechTitle.textContent || ui.topic.value));
  ui.topicSpeechPlay.addEventListener('click', playTopicSpeech);
  ui.topicSpeechBatchPlay.addEventListener('click', playTopicSpeechBatch);
  ui.topicPlay.addEventListener('click', () => startSeries('topic', topicItems()));
  ui.modelLoop.addEventListener('click', () => { if (current) startSeries('model', mode === 'topic' ? topicItems() : items); });
  ui.repeatThree.addEventListener('click', () => startSeries('shuffled', sourceOrderedItems, 3));
  try { ui.repeatTwice.checked = localStorage.getItem('naigen-repeat-maxims-twice') === 'true'; }
  catch { /* Repeat mode can still be selected for this session. */ }
  ui.repeatTwice.addEventListener('change', () => {
    try { localStorage.setItem('naigen-repeat-maxims-twice', String(ui.repeatTwice.checked)); }
    catch { /* Keep the selected mode for the current session. */ }
  });
  ui.speak.addEventListener('click', () => {
    if (recordPlaybackRun || trioPlayback) stopSeries();
    window.clearTimeout(seriesTimer);
    seriesTimer = null;
    const activeSeries = series;
    speakCurrent(activeSeries ? () => scheduleNext(activeSeries) : undefined);
  });
  try {
    const savedRate = Number(localStorage.getItem('naigen-model-playback-rate'));
    if (playbackRates.includes(savedRate)) modelPlaybackRate = savedRate;
  } catch { /* Playback speed can still be changed for this session. */ }
  ui.modelSpeed.value = String(modelPlaybackRate);
  ui.modelSpeed.addEventListener('change', () => {
    const selectedRate = Number(ui.modelSpeed.value);
    if (!playbackRates.includes(selectedRate)) return;
    modelPlaybackRate = selectedRate;
    try { localStorage.setItem('naigen-model-playback-rate', String(selectedRate)); }
    catch { /* Keep the selected speed for the current session. */ }
    if (quoteAudio) quoteAudio.playbackRate = selectedRate;
  });
  ui.pause.addEventListener('click', () => {
    if (!quoteAudio || !quotePlaybackActive) return;
    if (quoteAudio.paused) {
      quoteAudio.play().catch(() => {
        quotePlaybackActive = false;
        updatePauseButton();
        ui.speechStatus.textContent = 'Gemini音声を再生できませんでした。通信状態をご確認ください。';
      });
      ui.speechStatus.textContent = 'Gemini音声を再生中…';
    } else {
      quoteAudio.pause();
      ui.speechStatus.textContent = 'Gemini音声を一時停止中。';
    }
    updatePauseButton();
  });
  ui.previous.addEventListener('click', previousRandom);
  ui.previousTen.addEventListener('click', () => moveBy(-1, 10));
  ui.previousFifty.addEventListener('click', () => moveBy(-1, 50));
  ui.next.addEventListener('click', () => series ? advanceSeries(true) : randomOne());
  ui.orderedNext.addEventListener('click', nextInSourceOrder);
  ui.nextTen.addEventListener('click', () => moveBy(1, 10));
  ui.nextFifty.addEventListener('click', () => moveBy(1, 50));
  ui.stop.addEventListener('click', stopSeries);
  ui.record.addEventListener('click', toggleRecording);
  ui.recordAll.addEventListener('click', playAllRecords);
  ui.recordTrio.addEventListener('click', playModelSelfModel);
  ui.recordClear.addEventListener('click', deleteAllRecords);
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; ui.install.hidden = false; });
  ui.install.addEventListener('click', async () => { if (!installPrompt) return; installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; ui.install.hidden = true; });
  loadTopicSpeechManifest().catch(error => console.warn('Topic speech manifest prefetch failed:', error.message));
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js?v=103').catch(() => {});

  ui.total.textContent = `${items.length}件`;
  renderLibrary();
  const counts = new Map();
  for (const item of items) counts.set(item.topic, (counts.get(item.topic) || 0) + 1);
  [...counts.keys()].sort((a, b) => a.localeCompare(b, 'ja')).forEach(topic => {
    const option = document.createElement('option'); option.value = topic; option.textContent = `${topic} · ${counts.get(topic)}`; ui.topic.append(option);
  });
  Object.keys(topicSpeechSets).forEach(topic => {
    const button = document.createElement('button');
    button.className = 'button button-outline topic-speech-topic';
    button.type = 'button';
    button.dataset.speechTopic = topic;
    button.textContent = topic;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => renderTopicSpeech(topic));
    ui.topicSpeechButtons.append(button);
  });
  if (topicSpeechSets[ui.topic.value]) renderTopicSpeech(ui.topic.value);
  updateTopicCount();
  updatePauseButton();
  const first = chooseRandom();
  rememberRandom(first);
  renderItem(first);
  loadRecords();
})();
