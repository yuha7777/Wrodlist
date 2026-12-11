(function () {
  const array = document.querySelector('.array');
  const baseData = Array.isArray(window.wordData) ? window.wordData : [];
  const synth = window.speechSynthesis;
  const status = document.querySelector('#speechStatus');
  const rateInput = document.querySelector('#speechRate');
  const rateValue = document.querySelector('#rateValue');
  const settingsBackdrop = document.querySelector('#settingsBackdrop');
  const openSettingsButton = document.querySelector('#openSettings');
  const closeSettingsButton = document.querySelector('#closeSettings');
  const doneSettingsButton = document.querySelector('#doneSettings');
  const darkModeToggle = document.querySelector('#darkModeToggle');

  const CUSTOM_WORDS_KEY = 'wordbook-custom-words';
  const SEARCH_HINT = '英単語・意味・活用形で検索（例：played / plays / 過去形）';

  let customWords = [];
  try {
    const saved = JSON.parse(localStorage.getItem(CUSTOM_WORDS_KEY) || '[]');
    if (Array.isArray(saved)) {
      const baseNames = new Set(baseData.map(item => String(item.word || '').toLocaleLowerCase()));
      customWords = saved.filter(item => !baseNames.has(String(item.word || '').toLocaleLowerCase()));
    }
  } catch (error) {
    console.warn('保存済み単語を読み込めませんでした。', error);
  }
  let data = [...baseData, ...customWords];

  function saveCustomWords() {
    try {
      localStorage.setItem(CUSTOM_WORDS_KEY, JSON.stringify(customWords));
      return true;
    } catch (error) {
      alert('保存できませんでした。ブラウザーの保存容量やプライベートモードを確認してください。');
      return false;
    }
  }

  function applyTheme(isDark) {
    document.body.classList.toggle('dark-mode', isDark);
    darkModeToggle.checked = isDark;
    try { localStorage.setItem('wordbook-dark-mode', isDark ? 'on' : 'off'); } catch (error) {}
  }
  let savedDarkMode = false;
  try { savedDarkMode = localStorage.getItem('wordbook-dark-mode') === 'on'; } catch (error) {}
  applyTheme(savedDarkMode);
  darkModeToggle.addEventListener('change', () => applyTheme(darkModeToggle.checked));

  function openSettings() {
    settingsBackdrop.classList.add('is-open');
    openSettingsButton.setAttribute('aria-expanded', 'true');
    closeSettingsButton.focus();
  }
  function closeSettings() {
    settingsBackdrop.classList.remove('is-open');
    openSettingsButton.setAttribute('aria-expanded', 'false');
    openSettingsButton.focus();
  }
  openSettingsButton.addEventListener('click', openSettings);
  closeSettingsButton.addEventListener('click', closeSettings);
  doneSettingsButton.addEventListener('click', closeSettings);
  settingsBackdrop.addEventListener('click', event => {
    if (event.target === settingsBackdrop) closeSettings();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && settingsBackdrop.classList.contains('is-open')) closeSettings();
    if (event.key === 'Escape' && addBackdrop.classList.contains('is-open')) closeAddModal();
  });

  function speakEnglish(text, label) {
    if (!('speechSynthesis' in window)) {
      status.textContent = 'このブラウザーは音声読み上げに対応していません。';
      return;
    }
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = Number(rateInput.value);
    utterance.pitch = 1;
    utterance.volume = 1;
    const voices = synth.getVoices();
    const englishVoice = voices.find(voice => voice.lang.toLowerCase() === 'en-us')
      || voices.find(voice => voice.lang.toLowerCase().startsWith('en-'));
    if (englishVoice) utterance.voice = englishVoice;
    utterance.onstart = () => { status.textContent = `読み上げ中：${label}`; };
    utterance.onend = () => { status.textContent = '読み上げが終わりました。'; };
    utterance.onerror = () => { status.textContent = '読み上げに失敗しました。端末の音声設定を確認してください。'; };
    synth.speak(utterance);
  }

  document.querySelector('#stopSpeech').addEventListener('click', () => {
    synth.cancel();
    status.textContent = '読み上げを停止しました。';
  });
  rateInput.addEventListener('input', () => {
    rateValue.textContent = Number(rateInput.value).toFixed(1);
  });

  // 検索欄と「ワード追加」ボタンをページ上部に追加
  const toolbar = document.createElement('section');
  toolbar.className = 'word-toolbar';
  toolbar.innerHTML = `
    <input id="wordSearch" type="search" aria-label="単語検索" placeholder="${SEARCH_HINT}">
    <button type="button" id="openAddWord">＋ ワード追加</button>
    <button type="button" id="saveDataJs" class="save-data-button">data.jsを保存</button>
  `;
  array.parentElement.insertBefore(toolbar, array);
  const searchInput = toolbar.querySelector('#wordSearch');

  // data.jsとして再利用できる形式で、登録済み単語をまとめて保存する
  function downloadDataJs() {
    const source = 'window.wordData = ' + JSON.stringify(data, null, 2) + ';\n';
    const blob = new Blob([source], { type: 'text/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'data.js';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function saveDataJs() {
    const source = 'window.wordData = ' + JSON.stringify(data, null, 2) + ';\n';
    if (window.showSaveFilePicker) {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: 'data.js',
          types: [{ description: 'JavaScriptファイル', accept: { 'text/javascript': ['.js'] } }]
        });
        const writable = await handle.createWritable();
        await writable.write(source);
        await writable.close();
        status.textContent = '更新した data.js を保存しました。';
        return;
      } catch (error) {
        if (error && error.name === 'AbortError') return;
        console.warn('ファイル保存ダイアログを利用できませんでした。', error);
      }
    }
    downloadDataJs();
    status.textContent = '更新版 data.js をダウンロードしました。元の data.js と置き換えてください。';
  }
  toolbar.querySelector('#saveDataJs').addEventListener('click', saveDataJs);

  // 追加フォーム用モーダル
  const addBackdrop = document.createElement('div');
  addBackdrop.className = 'add-backdrop';
  addBackdrop.id = 'addWordBackdrop';
  addBackdrop.innerHTML = `
    <section class="add-window" role="dialog" aria-modal="true" aria-labelledby="addWordTitle">
      <div class="add-header">
        <h2 id="addWordTitle">ワード追加</h2>
        <button type="button" class="secondary-button" id="closeAddWord" aria-label="閉じる">×</button>
      </div>
      <form id="addWordForm">
        <label class="form-field">単語名 <span class="required">必須</span>
          <input id="newWord" type="text" required autocomplete="off" placeholder="例：study">
        </label>
        <label class="form-field">品詞 <span class="required">必須</span>
          <select id="newPos" required>
            <option value="">品詞を選択</option>
            <option>動詞</option><option>名詞</option><option>形容詞</option>
            <option>副詞</option><option>代名詞</option><option>前置詞</option>
            <option>接続詞</option><option>感動詞</option><option>助動詞</option><option>冠詞</option>
          </select>
        </label>
        <div id="conjugationEditor" class="form-section" hidden>
          <h3>活用</h3>
          <p class="form-help">当てはまる形を入力してください。空欄は保存されません。</p>
          <div id="conjugationFields"></div>
        </div>
        <div class="form-section">
          <h3>発音記号 <span class="optional">任意</span></h3>
          <input id="newPronunciation" type="text" placeholder="例：ˈstʌdi">
        </div>
        <div class="form-section">
          <h3>意味</h3>
          <p class="form-help">意味を1つずつ入力し、「＋ 意味を追加」で欄を増やせます。</p>
          <div id="meaningFields"></div>
          <button type="button" class="small-add-button" id="addMeaning">＋ 意味を追加</button>
        </div>
        <div class="form-section">
          <h3>例文</h3>
          <p class="form-help">最初の2文を入力できます。必要なら例文欄を追加できます。</p>
          <div id="exampleFields"></div>
          <button type="button" class="small-add-button" id="addExample">＋ 例文を追加</button>
        </div>
        <div class="form-actions">
          <button type="button" class="secondary-button" id="cancelAddWord">キャンセル</button>
          <button type="submit">単語カードに追加</button>
        </div>
      </form>
    </section>
  `;
  document.body.appendChild(addBackdrop);

  const posSelect = addBackdrop.querySelector('#newPos');
  const conjugationEditor = addBackdrop.querySelector('#conjugationEditor');
  const conjugationFields = addBackdrop.querySelector('#conjugationFields');
  const meaningFields = addBackdrop.querySelector('#meaningFields');
  const exampleFields = addBackdrop.querySelector('#exampleFields');
  const addForm = addBackdrop.querySelector('#addWordForm');

  const conjugationTypes = {
    '動詞': ['過去形', '三単現のs', '現在分詞', '過去分詞'],
    '名詞': ['複数形'],
    '形容詞': ['比較級', '最上級'],
    '副詞': ['比較級', '最上級'],
    '代名詞': ['所有格', '目的格', '所有代名詞', '再帰代名詞', ],
    '助動詞': ['否定形']
  };

  function addTextField(container, placeholder, className) {
    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = placeholder;
    input.className = className || '';
    input.autocomplete = 'off';
    container.appendChild(input);
    return input;
  }

  function updateConjugationFields() {
    const labels = conjugationTypes[posSelect.value] || [];
    conjugationFields.replaceChildren();
    conjugationEditor.hidden = labels.length === 0;
    labels.forEach(label => {
      const wrapper = document.createElement('label');
      wrapper.className = 'form-field compact-field';
      wrapper.textContent = label;
      const input = document.createElement('input');
      input.type = 'text';
      input.dataset.formLabel = label;
      input.placeholder = `${label}を入力`;
      wrapper.appendChild(input);
      conjugationFields.appendChild(wrapper);
    });
  }
  posSelect.addEventListener('change', updateConjugationFields);

  function addMeaningField(value = '') {
    const row = document.createElement('div');
    row.className = 'dynamic-input-row';
    const input = addTextField(row, '例：勉強する', 'meaning-input');
    input.value = value;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove-field-button';
    remove.textContent = '－';
    remove.setAttribute('aria-label', 'この意味欄を削除');
    remove.addEventListener('click', () => {
      if (meaningFields.children.length > 1) row.remove();
      else input.value = '';
    });
    row.appendChild(remove);
    meaningFields.appendChild(row);
  }

  function addExampleField(value = '') {
    const row = document.createElement('div');
    row.className = 'dynamic-input-row';
    const input = addTextField(row, '例：I study English every day.', 'example-input');
    input.value = value;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove-field-button';
    remove.textContent = '－';
    remove.setAttribute('aria-label', 'この例文欄を削除');
    remove.addEventListener('click', () => {
      if (exampleFields.children.length > 2) row.remove();
      else input.value = '';
    });
    row.appendChild(remove);
    exampleFields.appendChild(row);
  }

  addBackdrop.querySelector('#addMeaning').addEventListener('click', () => addMeaningField());
  addBackdrop.querySelector('#addExample').addEventListener('click', () => addExampleField());
  addBackdrop.querySelector('#closeAddWord').addEventListener('click', closeAddModal);
  addBackdrop.querySelector('#cancelAddWord').addEventListener('click', closeAddModal);
  addBackdrop.addEventListener('click', event => {
    if (event.target === addBackdrop) closeAddModal();
  });

  function resetAddForm() {
    addForm.reset();
    conjugationFields.replaceChildren();
    conjugationEditor.hidden = true;
    meaningFields.replaceChildren();
    exampleFields.replaceChildren();
    addMeaningField();
    addExampleField();
    addExampleField();
  }
  function openAddModal() {
    resetAddForm();
    addBackdrop.classList.add('is-open');
    addBackdrop.querySelector('#newWord').focus();
  }
  function closeAddModal() {
    addBackdrop.classList.remove('is-open');
  }
  toolbar.querySelector('#openAddWord').addEventListener('click', openAddModal);

  function renderWords(query = '') {
    array.replaceChildren();
    const q = query.trim().toLocaleLowerCase();
    const filtered = data.filter(item => {
      // 例文(item.eg)は検索対象に含めない
      const searchable = [
        item.word, item.PoS, item.pronunciation, item.conjugation, item.Japanese
      ].join(' ').toLocaleLowerCase();
      return searchable.includes(q);
    });

    if (filtered.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-result';
      empty.textContent = q ? '一致する単語が見つかりませんでした。' : '単語データがありません。';
      array.appendChild(empty);
      return;
    }

    filtered.forEach(item => {
      const card = document.createElement('section');
      const posClassMap = {
        '動詞': 'pos-verb', '名詞': 'pos-noun', '形容詞': 'pos-adjective',
        '副詞': 'pos-adverb', '代名詞': 'pos-pronoun', '前置詞': 'pos-preposition',
        '接続詞': 'pos-conjunction', '感動詞': 'pos-interjection', '助動詞': 'pos-auxiliaryverb', '冠詞': 'article'
      };
      card.className = `list ${posClassMap[item.PoS] || 'pos-other'}`;
      card.dataset.pos = item.PoS || 'その他';
      const heading = document.createElement('div');
      heading.className = 'word-heading';
      const title = document.createElement('h2');
      title.textContent = item.word || '';
      const wordButton = document.createElement('button');
      wordButton.type = 'button';
      wordButton.textContent = '▶ 単語を聞く';
      wordButton.addEventListener('click', () => speakEnglish(item.word, item.word));
      heading.append(title, wordButton);
      card.appendChild(heading);

      const ul = document.createElement('ul');
      const fields = [
        ['発音', item.pronunciation],
        ['品詞', item.PoS],
        ['活用', item.conjugation],
        ['意味', item.Japanese]
      ];
      fields.forEach(([label, value]) => {
        if (!value || (label === '活用' && !String(value).trim())) return;
        const li = document.createElement('li');
        li.className = 'listItem';
        const strong = document.createElement('strong');
        strong.textContent = label + '：';
        const span = document.createElement('span');

        if (label === '活用') {
          String(value).split(/\n+/).map(line => line.trim()).filter(Boolean).forEach(line => {
            const match = line.match(/^([^:：]+)[:：]\s*(.+)$/);
            const row = document.createElement('div');
            row.className = 'conjugation-line';
            if (match) {
              const formLabel = document.createElement('span');
              formLabel.className = 'conjugation-label';
              formLabel.textContent = match[1] + '：';
              const formWord = document.createElement('span');
              formWord.className = 'conjugation-word';
              formWord.textContent = match[2];
              const button = document.createElement('button');
              button.type = 'button';
              button.className = 'conjugation-play-button';
              button.innerHTML = '<span class="material-symbols-rounded" aria-hidden="true">play_arrow</span>';
              button.setAttribute('aria-label', `${item.word}の${match[1]} ${match[2]}を聞く`);
              // readの過去形・過去分詞だけ、表示はreadのまま発音をredにする
              const pronunciationText = item.word.toLowerCase() === 'read'
                && (match[1] === '過去形' || match[1] === '過去分詞') ? 'red' : match[2];
              button.addEventListener('click', () => speakEnglish(pronunciationText, `${item.word} の${match[1]}`));
              row.append(formLabel, formWord, button);
            } else {
              row.textContent = line;
            }
            span.appendChild(row);
          });
        } else if (label === '意味') {
          const meanings = String(value).split(/\n+/).map(line => line.trim()).filter(Boolean);
          const list = document.createElement('ul');
          list.className = 'meaning-list';
          meanings.forEach(meaning => {
            const text = meaning.replace(/^[・•\-]\s*/, '');
            const liMeaning = document.createElement('li');
            liMeaning.textContent = text;
            list.appendChild(liMeaning);
          });
          span.appendChild(list);
        } else {
          span.textContent = value;
        }
        li.append(strong, span);
        ul.appendChild(li);
      });

      const exampleLines = String(item.eg || '').split(/\n+/).map(line => line.trim()).filter(Boolean);
      if (exampleLines.length) {
        const examples = document.createElement('li');
        examples.className = 'listItem';
        const exampleTitle = document.createElement('strong');
        exampleTitle.textContent = '例文：';
        examples.appendChild(exampleTitle);
        exampleLines.forEach((sentence, index) => {
          const row = document.createElement('div');
          row.className = 'example-line';
          const text = document.createElement('span');
          text.textContent = sentence;
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = '▶ 聞く';
          button.addEventListener('click', () => speakEnglish(sentence, `${item.word} の例文 ${index + 1}`));
          row.append(text, button);
          examples.appendChild(row);
        });
        ul.appendChild(examples);
      }
      card.appendChild(ul);
      array.appendChild(card);
    });
  }

  searchInput.addEventListener('input', () => renderWords(searchInput.value));

  addForm.addEventListener('submit', event => {
    event.preventDefault();
    const word = addBackdrop.querySelector('#newWord').value.trim();
    const pos = posSelect.value;
    if (!word || !pos) {
      alert('単語名と品詞は必須です。');
      return;
    }
    if (data.some(item => String(item.word).toLocaleLowerCase() === word.toLocaleLowerCase())) {
      alert('同じ単語がすでに登録されています。検索して確認してください。');
      return;
    }

    const conjugationLines = [...conjugationFields.querySelectorAll('input[data-form-label]')]
      .map(input => ({ label: input.dataset.formLabel, value: input.value.trim() }))
      .filter(item => item.value)
      .map(item => `${item.label}:${item.value}`);
    const meanings = [...meaningFields.querySelectorAll('.meaning-input')]
      .map(input => input.value.trim()).filter(Boolean);
    const examples = [...exampleFields.querySelectorAll('.example-input')]
      .map(input => input.value.trim()).filter(Boolean);

    if (meanings.length === 0) {
      alert('意味を1つ以上入力してください。');
      return;
    }
    if (examples.length < 2) {
      alert('例文を2文以上入力してください。');
      return;
    }

    const newItem = {
      word,
      PoS: pos,
      pronunciation: addBackdrop.querySelector('#newPronunciation').value.trim(),
      conjugation: conjugationLines.length ? '\n' + conjugationLines.join('\n') : '',
      Japanese: '\n' + meanings.map(value => `・${value}`).join('\n'),
      eg: '\n' + examples.join('\n')
    };
    customWords.push(newItem);
    if (!saveCustomWords()) {
      customWords.pop();
      return;
    }
    data.push(newItem);
    closeAddModal();
    searchInput.value = '';
    renderWords();
    status.textContent = `「${word}」を追加しました。data.jsへの保存を選択してください。`;
    // 追加操作の直後に data.js の保存先を選べるようにする
    saveDataJs();
  });

  renderWords();
  if ('speechSynthesis' in window) synth.getVoices();
})();
