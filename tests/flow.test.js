const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const path = require('path');
const appFile = path.join(__dirname, '..', 'app.js');
const htmlFile = path.join(__dirname, '..', 'index.html');

class Element {
  constructor(id = '') {
    this.id = id;
    this.children = [];
    this.listeners = {};
    this.classList = { add() {}, remove() {}, toggle() {} };
    this.style = {};
    this.value = '';
    this._text = '';
  }
  set textContent(value) { this._text = value; this.children = []; }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
  append(child) { this.children.push(child); }
  replaceChildren(...children) { this.children = children; this._text = ''; }
  addEventListener(type, handler) { this.listeners[type] = handler; }
  click() { this.listeners.click?.({}); }
  focus() {}
  querySelectorAll() { return this.children; }
}

const elements = Object.fromEntries([
  'overlay', 'start', 'header-start', 'bottom-start', 'close', 'conversation', 'step-label', 'progress', 'language',
  'mic', 'mic-status', 'mic-hint', 'replay', 'answer-form', 'answer', 'quick'
].map(id => [id, new Element(id)]));
elements.language.value = 'en-IN';
const document = {
  body: { style: {} }, activeElement: elements.start,
  getElementById: id => elements[id], createElement: () => new Element()
};
const spoken = [];
const speechSynthesis = { cancel() {}, speak(utterance) { spoken.push(utterance.text); } };
class SpeechSynthesisUtterance { constructor(text) { this.text = text; } }
const window = { SpeechRecognition: null, webkitSpeechRecognition: null, speechSynthesis };
const context = { document, window, speechSynthesis, SpeechSynthesisUtterance, navigator: {}, console };
vm.runInNewContext(fs.readFileSync(appFile, 'utf8'), context);

const send = value => {
  elements.answer.value = value;
  elements['answer-form'].listeners.submit({ preventDefault() {} });
};
elements.start.click();
send('I have a referral for the skin doctor');
assert.match(elements.conversation.textContent, /Is that right/);
elements.quick.children[1].click();
send('I have a dermatology referral');
elements.quick.children[0].click();
send('a referral slip and ID');
send('Where should I register?');
assert.match(elements.conversation.textContent, /I have a dermatology referral/);
assert.match(elements.conversation.textContent, /I have a referral slip and ID/);
assert.match(elements.conversation.textContent, /Could you please tell me where I should ask first/);
assert.equal(elements.progress.style.width, '100%');
assert.match(spoken.at(-1), /Could you please tell me where I should ask first/);
elements.quick.children[2].click();
assert.equal(elements.progress.style.width, '25%');
console.log('PASS: correction, documents, practice, spoken final script, restart');

const html = fs.readFileSync(htmlFile, 'utf8');
for (const id of Object.keys(elements)) assert(html.includes(`id="${id}"`), `Missing HTML element: ${id}`);
console.log('PASS: JavaScript control IDs exist in HTML');

class FakeRecognition {
  constructor() { FakeRecognition.last = this; }
  start() {}
  stop() { this.onend?.(); }
}
const voiceElements = Object.fromEntries(Object.keys(elements).map(id => [id, new Element(id)]));
voiceElements.language.value = 'en-IN';
const voiceDocument = {
  body: { style: {} }, activeElement: voiceElements.start,
  getElementById: id => voiceElements[id], createElement: () => new Element()
};
vm.runInNewContext(fs.readFileSync(appFile, 'utf8'), {
  document: voiceDocument, window: { SpeechRecognition: FakeRecognition }, navigator: {}, console
});
voiceElements['header-start'].click();
voiceElements.mic.click();
FakeRecognition.last.onresult({ results: [[{ transcript: 'I have a skin referral', confidence: 0.94 }]] });
FakeRecognition.last.onend();
assert.match(voiceElements.conversation.textContent, /Is that right/);
voiceElements.mic.click();
FakeRecognition.last.onresult({ results: [[{ transcript: 'yes', confidence: 0.2 }]] });
FakeRecognition.last.onend();
assert.equal(voiceElements.answer.value, 'yes');
assert.equal(voiceElements.progress.style.width, '50%');
voiceElements.language.value = 'hi-IN';
voiceElements.language.listeners.change();
assert.match(voiceElements.conversation.textContent, /आप अस्पताल क्यों/);
console.log('PASS: microphone transcript, low-confidence review, Hindi prompt');
