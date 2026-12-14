/* The Parallel Group Chat. All story content is drawn from the supplied GDD.
   Runs as a SugarCube 2 custom macro and as an offline HTML player. */
(function () {
  'use strict';
  const story = window.PGC_STORY;
  const inTwine = typeof Macro !== 'undefined' && typeof State !== 'undefined' && typeof Engine !== 'undefined';
  let offlineState = null;
  let offlineRoot = null;
  let currentRoot = null;
  const session = { current: null, previous: null };
  const sceneMap = { Start: ['start'], Library: ['library'], Cafeteria: ['cafeteria'], Discussion: ['discussion'], Stopped: ['stopped'] };
  for (const key of ['WW', 'WU', 'UW', 'UU']) sceneMap['Bridge ' + key] = ['bridge', key];
  for (const row of story.routes) sceneMap['Route ' + String(row.id).padStart(2, '0')] = ['route', row.id];
  for (const key of 'ABCD') sceneMap['Ending ' + key] = ['ending', key];

  function fresh() {
    return { scene: 'start', initial: { noah: null, lea: null }, final: { noah: null, lea: null }, changes: { noah: 0, lea: 0 }, route: null, ending: null, checkpoint: null, recorded: false, notice: '' };
  }
  function state() {
    if (inTwine) {
      if (!State.variables.pgc) State.variables.pgc = fresh();
      return State.variables.pgc;
    }
    if (!offlineState) offlineState = fresh();
    return offlineState;
  }
  function put(value) { if (inTwine) State.variables.pgc = value; else offlineState = value; }
  const escape = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function para(text) {
    const match = String(text).match(/^(Léa to the group|Léa|Noah|Max|Sam(?: messages both of them)?): (.*)$/);
    if (match) return '<p class="dialogue"><span class="speaker">' + escape(match[1]) + '</span>' + escape(match[2]) + '</p>';
    return '<p>' + escape(text) + '</p>';
  }
  const paragraphs = lines => lines.map(para).join('');
  const button = (label, action, className = 'secondary') => '<button type="button" class="' + className + '" data-action="' + action + '">' + escape(label) + '</button>';
  function shell(content, step, stopped = false) {
    return '<div class="pgc-shell"><a class="skip-link" href="#game-content">Skip to story</a><header class="topbar"><div class="brand"><span class="mark" aria-hidden="true">p</span>FROM PLAY TO PREVENTION</div>' + (stopped ? '' : button('Stop the game', 'stop', 'stop-top')) + '</header>' + (step ? '<nav class="progress" aria-label="Story progress">' + ['Library', 'Cafeteria', 'Aftermath'].map((label, i) => '<span' + (step === i + 1 ? ' class="active" aria-current="step"' : '') + '>0' + (i + 1) + ' / ' + label + '</span>').join('') + '</nav>' : '') + '<div id="game-content">' + content + '</div>' + (stopped ? '' : '<footer class="footer">The Parallel Group Chat &nbsp; / &nbsp; A story about choices and their consequences</footer>') + '</div>';
  }
  function go(passage) {
    if (!sceneMap[passage]) throw new Error('Unknown passage: ' + passage);
    if (inTwine) Engine.play(passage);
    else {
      offlineRoot.replaceChildren();
      render(sceneMap[passage][0], sceneMap[passage][1], offlineRoot);
    }
  }
  function stop() {
    const s = fresh(); s.scene = 'stopped'; put(s);
    go('Stopped');
  }
  function restart() {
    const s = fresh(); s.notice = 'Restarting outside the library. This is a new version of events.';
    put(s); go('Library');
  }
  function replay() {
    const old = state();
    if (!old.checkpoint) return restart();
    const s = fresh();
    s.initial = { ...old.checkpoint }; s.checkpoint = { ...old.checkpoint };
    s.notice = 'Rewinding to the cafeteria. Your library choices stay the same; each character can still change their mind once.';
    put(s); go('Cafeteria');
  }
  function response(who, stage, value) {
    const s = state();
    return story.choices[stage][who][stage === 'library' ? value : s.initial[who] + value];
  }
  function reveal(stage) {
    const s = state(); const positions = stage === 'library' ? s.initial : s.final;
    return '<div class="selection-reveal" aria-label="The chosen responses">' + [['noah', 'Noah'], ['lea', 'Léa']].map(([who, name]) => '<p><span class="speaker">' + name + '</span>' + escape(response(who, stage, positions[who])) + '</p>').join('') + '</div>';
  }
  function pairForm(stage) {
    return '<form id="paired-choices" data-stage="' + stage + '" novalidate><div class="choices-grid">' + [['noah', 'Noah', 'N'], ['lea', 'Léa', 'L']].map(([who, name, initial]) => '<fieldset><legend><span class="character-tag" aria-hidden="true">' + initial + '</span>' + (stage === 'library' ? 'What does ' + name + ' say?' : 'How does ' + name + ' respond?') + '</legend>' + ['W', 'U'].map(value => '<label class="option"><input type="radio" name="' + who + '" value="' + value + '" required><span>' + escape(response(who, stage, value)) + '</span></label>').join('') + '<label class="option exit-option"><input type="radio" name="' + who + '" value="STOP"><span>Stop the game</span></label></fieldset>').join('') + '</div><p class="error" id="form-error" role="alert" hidden></p><div class="form-footer"><p>Choose one response for each character. Both choices will be revealed together.</p><button type="submit" class="primary">' + (stage === 'library' ? 'Continue together' : 'Reveal their responses') + ' <span aria-hidden="true">→</span></button></div></form>';
  }
  function menu() {
    return '<section class="end-menu"><h2>The story has ended.<br>What would you like to do?</h2><div class="menu-grid">' + button(session.previous ? 'Compare this ending with the previous one' : 'Discuss the choices and ending', 'discuss', '') + button('Replay from the cafeteria with different choices', 'replay', '') + button('Restart from outside the library', 'restart', '') + button('Stop the game', 'stop', '') + '</div></section>';
  }
  function summary(record, label) {
    const end = story.endings[record.ending];
    return '<section><p class="eyebrow">' + escape(label) + '</p><h2>' + escape(end.title) + '</h2>' + ['noah', 'lea'].map(who => '<p><strong>' + (who === 'noah' ? 'Noah' : 'Léa') + '</strong><br>' + (record.initial[who] === 'W' ? 'Initially willing to repair' : 'Initially unwilling to repair') + '; ' + (record.initial[who] === record.final[who] ? 'maintained that position.' : 'changed their mind.') + '</p>').join('') + '<p>' + escape(story.routes.find(r => r.id === record.route).text) + '</p>' + end.outcome.map(p => '<p>' + escape(p) + '</p>').join('') + '</section>';
  }
  function render(mode, arg, target) {
    const s = state(); s.scene = mode;
    let content = '', step = 0;
    if (mode === 'start') {
      content = '<section class="hero"><p class="eyebrow">An interactive story · Ages 12–16</p><h1>The parallel<br>group chat.</h1><p class="lead">A private message was shared. A new group left someone out. Now Noah and Léa have to decide what happens next.</p><div class="button-row">' + button('Begin the story →', 'begin', 'primary') + '</div></section><div class="intro-grid"><section><h2>Two perspectives.</h2><p>You choose both Noah’s and Léa’s responses. At the library, choose their first reactions. In the cafeteria, each can change their mind once.</p></section><section><h2>Space to try again.</h2><p>There is no score. Explore the consequences, discuss what happened, or replay with different choices. You can stop at any time.</p></section></div><details><summary>Before the meeting</summary>' + paragraphs(story.setting) + '</details><details><summary>Meet the characters</summary><div class="cast-grid">' + story.cast.map(c => '<section><h3>' + escape(c.name) + '</h3><p>' + escape(c.knowledge) + '</p></section>').join('') + '</div></details>';
    } else if (mode === 'library') {
      step = 1;
      const intro = story.intro.slice(1, -1);
      content = '<p class="eyebrow">Friday · 7:35 · Outside the school library</p><h1 class="scene-heading">Before class.</h1>' + (s.notice ? '<p class="notice" role="status">' + escape(s.notice) + '</p>' : '') + '<div class="story">' + paragraphs(intro) + '</div><h2 class="decision-title">Choose their first responses.</h2><p class="note">You control both characters. Each will have one opportunity to change their mind later. Selecting Stop the game in either question ends the game.</p>' + pairForm('library');
      s.notice = '';
    } else if (mode === 'bridge') {
      if (!s.checkpoint || s.initial.noah + s.initial.lea !== arg) return restart();
      step = 1;
      content = '<p class="eyebrow">Outside the library</p><h1 class="scene-heading">The conversation continues.</h1>' + reveal('library') + '<div class="story">' + paragraphs(story.bridges[arg]) + '</div><div class="button-row">' + button('Continue to the cafeteria →', 'cafeteria', 'primary') + '</div>';
    } else if (mode === 'cafeteria') {
      if (!s.checkpoint) return restart();
      step = 2;
      let context = '';
      if (s.initial.noah === 'W' && s.initial.lea === 'W') context = 'Both characters were willing to repair the situation.';
      else if (s.initial.noah === 'U' && s.initial.lea === 'U') context = 'Neither character was initially willing to repair the situation.';
      else context = (s.initial.noah === 'W' ? 'Noah was willing to repair the situation. Léa was not.' : 'Léa was willing to repair the situation. Noah was not.');
      const seating = { WW: 'They sit beside each other when Sam waves them over.', WU: 'They head to the cafeteria separately.', UW: 'Léa heads towards the cafeteria. Noah follows a few steps behind.', UU: 'They arrive separately and sit apart.' }[s.initial.noah + s.initial.lea];
      const lines = story.cafeteria.slice(1);
      content = '<p class="eyebrow">Friday · Before the 7:45 science meeting</p><h1 class="scene-heading">Another notification.</h1>' + (s.notice ? '<p class="notice" role="status">' + escape(s.notice) + '</p>' : '') + '<div class="story">' + para(seating) + paragraphs(lines.slice(0, 3)) + '<div class="chat" aria-label="Messages in the parallel group"><div class="chat-head">Class 3B — no drama 🤫</div><div class="chat-body"><p class="chat-bubble">' + escape(lines[3]) + '</p><p class="reactions">😂 &nbsp; 2 reactions</p><p class="chat-reply">“Can we stop?”</p></div></div>' + paragraphs(lines.slice(5)) + '</div><h2 class="decision-title">What happens now?</h2><p class="note">' + escape(context) + ' Now each can maintain that position or use their one change of mind. These choices lead to the ending.</p>' + pairForm('cafeteria');
      s.notice = '';
    } else if (mode === 'route') {
      if (!s.route || s.route !== arg) return restart();
      step = 2;
      const r = story.routes.find(row => row.id === s.route);
      content = '<p class="eyebrow">At the cafeteria table</p><h1 class="scene-heading">Their responses.</h1>' + reveal('cafeteria') + '<p class="route-reflection">' + escape(r.text) + '</p><div class="button-row">' + button('See what follows →', 'ending', 'primary') + '</div>';
    } else if (mode === 'ending') {
      if (!s.route || s.ending !== arg) return restart();
      step = 3;
      if (!s.recorded) {
        session.previous = session.current;
        session.current = { initial: { ...s.initial }, final: { ...s.final }, route: s.route, ending: s.ending };
        s.recorded = true;
      }
      const end = story.endings[arg];
      content = '<p class="ending-label">An ending</p><h1 class="scene-heading">' + escape(end.title) + '</h1><div class="story">' + paragraphs(end.scene) + end.closing.map(p => '<p class="closing">' + escape(p) + '</p>').join('') + '<section class="outcome"><h2>What has changed</h2>' + paragraphs(end.outcome) + '</section></div>' + menu();
    } else if (mode === 'discussion') {
      if (!s.ending) return restart();
      step = 3;
      content = '<p class="eyebrow">Out of character</p><h1 class="scene-heading">' + (session.previous ? 'Two versions of the same morning.' : 'Let’s discuss.') + '</h1><p class="note">Consider what the characters changed and what remained beyond their control. There are no points or grades.</p>' + (session.current ? '<div class="compare">' + (session.previous ? summary(session.previous, 'Previous version') : '') + summary(session.current, 'This version') + '</div>' : '') + '<ol class="discussion-list">' + story.prompts.map(p => '<li>' + escape(p.replace(/^“|”$/g, '')) + '</li>').join('') + '</ol><div class="button-row">' + button('Return to the ending', 'ending', 'primary') + button('Replay from the cafeteria', 'replay') + button('Restart from the library', 'restart') + button('Stop the game', 'stop') + '</div>';
    } else if (mode === 'stopped') {
      content = '<section class="stopped"><p class="eyebrow">Out of character</p><h1>The game has stopped.</h1><p>We’re out of character.</p></section>';
    } else throw new Error('Unknown scene: ' + mode);

    const root = document.createElement('div');
    root.className = 'pgc-app'; root.innerHTML = shell(content, step, mode === 'stopped');
    target.appendChild(root); currentRoot = root;
    root.querySelectorAll('[data-action]').forEach(el => el.addEventListener('click', () => action(el.dataset.action)));
    const form = root.querySelector('#paired-choices');
    if (form) {
      form.addEventListener('change', event => { if (event.target.value === 'STOP') stop(); });
      form.addEventListener('submit', event => {
        event.preventDefault();
        const fields = new FormData(form);
        const noah = fields.get('noah'), lea = fields.get('lea');
        if (noah === 'STOP' || lea === 'STOP') return stop();
        if (!['W', 'U'].includes(noah) || !['W', 'U'].includes(lea)) {
          const error = root.querySelector('#form-error'); error.hidden = false;
          error.textContent = 'Choose one response for both Noah and Léa before continuing.';
          form.querySelector('input[name="' + (!noah ? 'noah' : 'lea') + '"]').focus();
          return;
        }
        const st = state();
        if (form.dataset.stage === 'library') {
          st.initial = { noah, lea }; st.checkpoint = { noah, lea };
          go('Bridge ' + noah + lea);
        } else {
          st.final = { noah, lea };
          st.changes = { noah: Number(noah !== st.initial.noah), lea: Number(lea !== st.initial.lea) };
          const changes = st.changes.noah ? (st.changes.lea ? 'Both' : 'Noah') : (st.changes.lea ? 'Léa' : 'Neither');
          const r = story.routes.find(row => row.initial === st.initial.noah + st.initial.lea && row.changes === changes);
          if (!r) throw new Error('No route for this pair of decisions');
          st.route = r.id; st.ending = r.ending;
          go('Route ' + String(r.id).padStart(2, '0'));
        }
      });
    }
    requestAnimationFrame(() => {
      if (currentRoot !== root) return;
      window.scrollTo(0, 0);
      const title = root.querySelector('h1');
      if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
    });
  }
  function action(name) {
    if (state().scene === 'stopped') return;
    if (name === 'stop') return stop();
    if (name === 'begin') { put(fresh()); return go('Library'); }
    if (name === 'cafeteria') return go('Cafeteria');
    if (name === 'ending') return go('Ending ' + state().ending);
    if (name === 'replay') return replay();
    if (name === 'restart') return restart();
    if (name === 'discuss') return go('Discussion');
  }

  const app = {
    render,
    startOffline(root) { offlineRoot = root; put(fresh()); go('Start'); },
    snapshot() { return JSON.parse(JSON.stringify(state())); },
    getSession() { return JSON.parse(JSON.stringify(session)); }
  };
  window.PGC = app;
  if (inTwine) {
    Config.history.controls = false;
    Config.history.maxStates = 1;
    setup.PGC = app;
    Macro.add('pgc', { handler() { app.render(this.args[0], this.args[1], this.output); } });
  }
}());
