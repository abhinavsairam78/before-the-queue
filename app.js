/* Before the Queue: all session data stays in memory and disappears on close. */
(() => {
  const $ = id => document.getElementById(id);
  const ui = {
    overlay: $('overlay'), start: $('start'), headerStart: $('header-start'), bottomStart: $('bottom-start'), close: $('close'), conversation: $('conversation'),
    step: $('step-label'), progress: $('progress'), language: $('language'),
    mic: $('mic'), micStatus: $('mic-status'), micHint: $('mic-hint'), replay: $('replay'),
    form: $('answer-form'), answer: $('answer'), quick: $('quick')
  };
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const asSentence = value => value.trim().replace(/[.!?।]+$/u, '');
  const phrases = {
    'en-IN': {
      visit: 'Tell me why you are visiting the hospital. You can mention a referral, department, or test.',
      confirm: heard => `I heard: “${heard}”. Is that right? Say yes, or tell me what to correct.`,
      correction: 'Please say the correct reason for your visit.',
      documents: 'What documents do you have with you? For example, a referral slip, records, or identification. You can say “not sure”.',
      practice: 'Imagine I work at the information desk. What would you say to ask for help?',
      final: 'You are ready to ask at the information desk. Here is a short script you can replay.',
      unknown: 'I cannot verify this hospital’s counters or process. Please confirm your next step with its staff.',
      script: (purpose, docs) => `Hello. ${asSentence(purpose)}. ${docs ? `${/^i have\b/i.test(docs) ? asSentence(docs) : `I have ${asSentence(docs)} with me`}. ` : ''}Could you please tell me where I should ask first?`,
      yes: 'Yes', no: 'Correct it', unsure: 'Not sure', skip: 'Skip practice', again: 'Start again', replay: 'Replay script', copy: 'Copy script'
    },
    'hi-IN': {
      visit: 'आप अस्पताल क्यों जा रहे हैं? रेफरल, विभाग या जाँच के बारे में बताइए।',
      confirm: heard => `मैंने सुना: “${heard}”। क्या यह सही है? हाँ कहें या सुधार बताइए।`,
      correction: 'कृपया आने का सही कारण बताइए।',
      documents: 'आपके पास कौन से कागज़ हैं? जैसे रेफरल पर्ची, पुराने रिकॉर्ड या पहचान पत्र।',
      practice: 'मान लीजिए मैं सूचना काउंटर पर हूँ। आप सहायता कैसे माँगेंगे?',
      final: 'आप सूचना काउंटर पर पूछने के लिए तैयार हैं। यह छोटा वाक्य फिर सुन सकते हैं।',
      unknown: 'मुझे इस अस्पताल के काउंटर या प्रक्रिया की पक्की जानकारी नहीं है। कर्मचारियों से पुष्टि करें।',
      script: (purpose, docs) => `नमस्ते। ${asSentence(purpose)}। ${docs ? `मेरे पास ${docs} हैं। ` : ''}कृपया बताइए, मुझे पहले कहाँ पूछना चाहिए?`,
      yes: 'हाँ', no: 'सुधारें', unsure: 'पक्का नहीं', skip: 'अभ्यास छोड़ें', again: 'फिर शुरू करें', replay: 'फिर सुनें', copy: 'कॉपी करें'
    },
    'ta-IN': {
      visit: 'நீங்கள் ஏன் மருத்துவமனைக்கு வருகிறீர்கள்? பரிந்துரை, பிரிவு அல்லது பரிசோதனை பற்றி சொல்லுங்கள்.',
      confirm: heard => `நான் கேட்டது: “${heard}”. இது சரியா? ஆம் என்று சொல்லுங்கள் அல்லது திருத்துங்கள்.`,
      correction: 'வருகைக்கான சரியான காரணத்தைச் சொல்லுங்கள்.',
      documents: 'உங்களிடம் என்ன ஆவணங்கள் உள்ளன? பரிந்துரைச் சீட்டு, பழைய பதிவுகள் அல்லது அடையாள அட்டை போன்றவை.',
      practice: 'நான் தகவல் மேசையில் இருப்பதாக நினைத்துக் கொள்ளுங்கள். உதவி கேட்க என்ன சொல்வீர்கள்?',
      final: 'தகவல் மேசையில் கேட்க நீங்கள் தயாராக உள்ளீர்கள். இந்தச் சிறிய வாசகத்தை மீண்டும் கேட்கலாம்.',
      unknown: 'இந்த மருத்துவமனையின் கவுண்டர் அல்லது நடைமுறையை என்னால் உறுதிப்படுத்த முடியாது. ஊழியர்களிடம் கேட்டு உறுதி செய்யுங்கள்.',
      script: (purpose, docs) => `வணக்கம். ${asSentence(purpose)}. ${docs ? `என்னிடம் ${docs} உள்ளது. ` : ''}முதலில் எங்கு கேட்க வேண்டும் என்று சொல்ல முடியுமா?`,
      yes: 'ஆம்', no: 'திருத்து', unsure: 'தெரியவில்லை', skip: 'பயிற்சியைத் தவிர்', again: 'மீண்டும் தொடங்கு', replay: 'மீண்டும் கேள்', copy: 'நகலெடு'
    }
  };

  let state = 'visit';
  let visit = '';
  let documents = '';
  let finalScript = '';
  let recognition = null;
  let listening = false;
  let currentPrompt = '';
  let lastFocus = null;
  const t = () => phrases[ui.language.value];

  function addMessage(text, kind = 'guide') {
    const node = document.createElement('div');
    node.className = `message ${kind}`;
    node.textContent = text;
    ui.conversation.append(node);
    ui.conversation.scrollTop = ui.conversation.scrollHeight;
  }

  function speak(text) {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = ui.language.value;
    utterance.rate = 0.91;
    speechSynthesis.speak(utterance);
  }

  function ask(text, readAloud = true) {
    currentPrompt = text;
    addMessage(text);
    if (readAloud) speak(text);
  }

  function setQuick(actions) {
    ui.quick.replaceChildren();
    for (const [label, handler] of actions) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', handler);
      ui.quick.append(button);
    }
  }

  function setStage(next) {
    state = next;
    const stage = { visit: 1, confirm: 2, correction: 2, documents: 3, practice: 4, final: 4 }[state];
    ui.step.textContent = `STEP ${stage} OF 4`;
    ui.progress.style.width = `${stage * 25}%`;
    ui.answer.value = '';
    ui.answer.placeholder = state === 'final' ? '' : 'Or type your answer here…';
    ui.form.classList.toggle('hidden', state === 'final');
    ui.mic.classList.toggle('hidden', state === 'final');
    ui.replay.classList.toggle('hidden', state === 'final');
    setQuick([]);
    if (state === 'visit') {
      ask(t().visit);
      if (ui.language.value === 'en-IN') setQuick([
        ['Try dermatology referral', () => submitAnswer('I have a referral for the skin doctor')],
        ['Try blood test visit', () => submitAnswer('I am here for a blood test')]
      ]);
    }
    if (state === 'confirm') {
      ask(t().confirm(visit));
      setQuick([[t().yes, confirmVisit], [t().no, requestCorrection]]);
    }
    if (state === 'correction') ask(t().correction);
    if (state === 'documents') {
      ask(t().documents);
      setQuick([[t().unsure, () => submitAnswer(t().unsure)]]);
    }
    if (state === 'practice') {
      ask(t().practice);
      setQuick([[t().skip, finish]]);
    }
    if (state === 'final') {
      finalScript = t().script(visit, documents);
      addMessage(t().final);
      ask(finalScript);
      addMessage(t().unknown, 'note');
      setQuick([[t().replay, () => speak(finalScript)], [t().copy, copyScript], [t().again, reset]]);
    }
    if (state === 'final') ui.quick.querySelectorAll('button')[0]?.focus();
    else ui.answer.focus();
  }

  function confirmVisit() {
    addMessage(t().yes, 'visitor');
    setStage('documents');
  }

  function requestCorrection() {
    addMessage(t().no, 'visitor');
    setStage('correction');
  }

  function isYes(value) { return /^(yes|yeah|yep|correct|right|haan|ha|हाँ|हां|ஆமா|ஆம்|சரி)(\s|[,.!?।]|$)/iu.test(value.trim()); }
  function isNo(value) { return /^(no|nope|wrong|incorrect|नहीं|नही|இல்லை|தவறு)(\s|[,.!?।]|$)/iu.test(value.trim()); }

  function submitAnswer(raw) {
    const value = raw.trim().slice(0, 500);
    if (!value || state === 'final') return;
    addMessage(value, 'visitor');
    ui.answer.value = '';
    if (state === 'visit' || state === 'correction') {
      visit = value;
      setStage('confirm');
    } else if (state === 'confirm') {
      if (isYes(value)) setStage('documents');
      else if (isNo(value)) setStage('correction');
      else { visit = value; setStage('confirm'); }
    } else if (state === 'documents') {
      documents = /^(none|not sure|unsure|don't know|नहीं|पक्का नहीं|தெரியவில்லை)$/iu.test(value) ? '' : value;
      setStage('practice');
    } else if (state === 'practice') finish();
  }

  function finish() { setStage('final'); }

  async function copyScript() {
    try { await navigator.clipboard.writeText(finalScript); addMessage('Copied to clipboard.', 'note'); }
    catch { addMessage('Copy is unavailable here. You can select the script above.', 'note'); }
  }

  function reset() {
    stopListening();
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    visit = ''; documents = ''; finalScript = '';
    ui.conversation.replaceChildren();
    setStage('visit');
  }

  function stopListening() {
    const wasListening = listening;
    listening = false;
    ui.mic.classList.remove('listening');
    ui.micStatus.textContent = 'Tap to speak';
    if (recognition && wasListening) recognition.stop();
  }

  function startListening() {
    if (!SpeechRecognition) {
      ui.micStatus.textContent = 'Speech recognition unavailable';
      ui.micHint.textContent = 'Please type your answer';
      ui.answer.focus();
      return;
    }
    if (listening) { stopListening(); return; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    recognition = new SpeechRecognition();
    recognition.lang = ui.language.value;
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = event => {
      const result = event.results[0][0];
      const words = result.transcript.trim();
      if (!words) return;
      if (result.confidence > 0 && result.confidence < 0.5) {
        ui.answer.value = words;
        addMessage(`I may have misheard: “${words}”. Check it, then press send or try again.`, 'note');
        ui.answer.focus();
      } else submitAnswer(words);
    };
    recognition.onerror = event => {
      const message = event.error === 'not-allowed' ? 'Microphone permission denied. Please type below.' :
        event.error === 'no-speech' ? 'I did not hear speech. Please try again.' :
        'Speech recognition stopped. You can type below.';
      addMessage(message, 'note');
      ui.answer.focus();
    };
    recognition.onend = () => {
      listening = false;
      ui.mic.classList.remove('listening');
      ui.micStatus.textContent = 'Tap to speak';
    };
    try {
      recognition.start();
      listening = true;
      ui.mic.classList.add('listening');
      ui.micStatus.textContent = 'Listening… tap to stop';
    } catch {
      addMessage('Microphone could not start. Please type below.', 'note');
      stopListening();
    }
  }

  function openPractice() {
    lastFocus = document.activeElement;
    ui.overlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    reset();
  }
  ui.start.addEventListener('click', openPractice);
  ui.headerStart.addEventListener('click', openPractice);
  ui.bottomStart.addEventListener('click', openPractice);
  ui.close.addEventListener('click', () => {
    stopListening();
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    ui.overlay.classList.add('hidden');
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  });
  ui.overlay.addEventListener('keydown', event => {
    if (event.key === 'Escape') ui.close.click();
    if (event.key === 'Tab') {
      const focusable = [...ui.overlay.querySelectorAll('button:not(.hidden),input:not(.hidden),select')].filter(el => el.offsetParent !== null);
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  ui.form.addEventListener('submit', event => { event.preventDefault(); submitAnswer(ui.answer.value); });
  ui.mic.addEventListener('click', startListening);
  ui.replay.addEventListener('click', () => speak(currentPrompt));
  ui.language.addEventListener('change', () => { stopListening(); reset(); });
  if (!SpeechRecognition) { ui.micHint.textContent = 'Speech unavailable here; type below'; }
})();
