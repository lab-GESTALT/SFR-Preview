'use strict';

(() => {
  const cfg = Object.assign(
    {
      externalUrl: '',
      embedUrl: '',
      embedHeight: 760,
      platformName: '招募问卷',
      estimatedTime: '约 2 分钟',
      contactEmail: '',
    },
    window.STARFINDER_FORM || {},
  );

  const byId = id => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'className') node.className = v;
      else if (k === 'dataset') Object.assign(node.dataset, v);
      else if (k in node) node[k] = v;
      else node.setAttribute(k, v);
    }
    if (kids.length) node.append(...kids.filter(Boolean));
    return node;
  };

  // Subtle pointer spotlight on the dark Observatory visual card
  const obs = byId('sf-observatory');
  if (obs && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    obs.addEventListener('pointermove', e => {
      const r = obs.getBoundingClientRect();
      if (!r.width || !r.height) return;
      obs.style.setProperty('--mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      obs.style.setProperty('--my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
    });
    obs.addEventListener('pointerleave', () => {
      obs.style.setProperty('--mx', '50%');
      obs.style.setProperty('--my', '45%');
    });
  }

  const est = byId('sf-est-time');
  if (est && cfg.estimatedTime) est.textContent = cfg.estimatedTime;

  const host = byId('sf-survey-host');
  if (!host) return;

  const isSafeHttp = url => {
    if (!url) return false;
    try {
      const u = new URL(url);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  };

  const hasEmbed = isSafeHttp(cfg.embedUrl);
  const hasExternal = isSafeHttp(cfg.externalUrl);

  // Mode 1: Inline embedded external survey (Tally dynamicHeight / Feishu / Tencent Survey etc.)
  if (hasEmbed) {
    const openUrl = hasExternal ? cfg.externalUrl : cfg.embedUrl;
    const isTally = (() => {
      try { return new URL(cfg.embedUrl).hostname.endsWith('tally.so'); }
      catch { return false; }
    })();

    const loading = el('div', { className: 'sf-embed-loading', textContent: `正在加载${cfg.platformName}…` });
    const iframe = el('iframe', {
      className: 'sf-embed-frame',
      title: `寻星者测试计划 ${cfg.platformName}`,
      loading: 'eager',
      frameBorder: '0',
      marginHeight: '0',
      marginWidth: '0',
      referrerPolicy: 'no-referrer-when-downgrade',
    });
    const baseHeight = Math.max(650, Number(cfg.embedHeight) || 920);
    iframe.style.minHeight = '650px';
    iframe.style.height = `${baseHeight}px`;
    iframe.addEventListener('load', () => loading.remove());

    if (isTally) {
      iframe.setAttribute('data-tally-src', cfg.embedUrl);
      iframe.src = cfg.embedUrl;
      iframe.classList.add('is-tally');
    } else {
      iframe.id = 'idy_frame';
      iframe.setAttribute('allowfullscreen', '');
      iframe.setAttribute(
        'sandbox',
        'allow-same-origin allow-scripts allow-modals allow-downloads allow-forms allow-popups allow-popups-to-escape-sandbox',
      );
      iframe.src = cfg.embedUrl;
    }

    const bar = el(
      'div',
      { className: 'sf-embed-bar' },
      el('span', { textContent: `已接入${cfg.platformName}，若当前浏览器未正常显示可点击右侧独立填写。` }),
      el('a', {
        href: openUrl,
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'section-link',
        textContent: '在新标签页打开 ↗',
      }),
    );

    host.replaceChildren(
      bar,
      el('div', { className: 'sf-embed-frame-wrap' + (isTally ? ' is-tally' : '') }, loading, iframe),
    );

    if (!isTally) {
      window.addEventListener('message', e => {
        if (e.origin !== 'https://wj.qq.com') return;
        const d = e.data;
        const h = typeof d === 'number'
          ? d
          : (d && typeof d === 'object' ? Number(d.height || d.frameHeight) : 0);
        if (Number.isFinite(h) && h >= 480 && h <= 3200) {
          iframe.style.height = `${Math.ceil(h)}px`;
        }
      });
    }

    if (isTally) {
      const widgetSrc = 'https://tally.so/widgets/embed.js';
      const initTally = () => {
        if (typeof window.Tally !== 'undefined' && typeof window.Tally.loadEmbeds === 'function') {
          window.Tally.loadEmbeds();
        }
      };
      if (typeof window.Tally !== 'undefined') {
        initTally();
      } else if (!document.querySelector(`script[src="${widgetSrc}"]`)) {
        const s = document.createElement('script');
        s.src = widgetSrc;
        s.async = true;
        s.onload = initTally;
        document.body.append(s);
      }
    }
    return;
  }

  // Mode 2: Direct external survey jump card
  if (hasExternal) {
    const card = el(
      'div',
      { className: 'sf-ext-card' },
      el('h3', { textContent: `前往${cfg.platformName}提交申请` }),
      el('p', {
        textContent: '为保护您的联系方式与课题隐私，本批次早期测试招募通过独立外部问卷收集。填写完成后我们将分批联系入选测试者。',
      }),
      el(
        'ul',
        { className: 'sf-ext-checklist' },
        el('li', { textContent: '· 称呼与当前科研/工作角色' }),
        el('li', { textContent: '· 所属学科或主要研究方向' }),
        el('li', { textContent: '· 常用绘图工具与目标投稿期刊' }),
        el('li', { textContent: '· 首选联系方式（邮箱 / 微信 / 飞书等）' }),
      ),
      el('a', {
        href: cfg.externalUrl,
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'btn-primary',
        textContent: `打开${cfg.platformName} ↗`,
      }),
    );
    host.replaceChildren(card);
    return;
  }

  // Mode 3: Interactive local pre-fill questionnaire (honest summary copy / export until external URL is configured)
  const TOOLS = [
    'Python / Matplotlib',
    'R / ggplot2',
    'Origin / Prism',
    'MATLAB',
    'Illustrator / Affinity',
    'LaTeX / TikZ',
    'Blender / 3D',
    '其他',
  ];

  const state = {
    name: '',
    role: '',
    field: '',
    tools: new Set(),
    scenario: '',
    channel: 'email',
    contact: '',
    consent: false,
  };

  function channelLabel(v) {
    return {
      email: '电子邮箱',
      wechat: '微信',
      feishu: '飞书',
      github: 'GitHub',
      other: '其他渠道',
    }[v] || v;
  }

  function channelPlaceholder(v) {
    return {
      email: 'name@university.edu',
      wechat: '微信号',
      feishu: '飞书账号或绑定邮箱',
      github: '@username',
      other: '请注明平台与账号',
    }[v] || '请输入联系方式';
  }

  function makeField(labelText, required, control, errorText = '') {
    const label = el('label', { htmlFor: control.id || '' }, labelText);
    if (required) label.append(el('span', { className: 'sf-req', textContent: '*', 'aria-hidden': 'true' }));
    const err = el('span', { className: 'sf-error', role: 'alert', textContent: errorText });
    const wrap = el('div', { className: 'sf-field' }, label, control, err);
    return { wrap, err };
  }

  function renderForm() {
    const nameIn = el('input', {
      id: 'sf-name',
      type: 'text',
      value: state.name,
      placeholder: '您的称呼或姓名',
      required: true,
      maxLength: 60,
    });
    const roleSel = el(
      'select',
      { id: 'sf-role', required: true },
      el('option', { value: '', textContent: '请选择当前身份' }),
      ...['硕士研究生', '博士研究生', '博士后 / 助理研究员', '高校教师 / PI', '科研院所或企业研发', '独立研究者 / 其他'].map(r =>
        el('option', { value: r, textContent: r, selected: state.role === r }),
      ),
    );
    const fieldIn = el('input', {
      id: 'sf-field',
      type: 'text',
      value: state.field,
      placeholder: '例如：计算生物学、气候科学、机器学习、神经科学',
      required: true,
      maxLength: 100,
    });
    const scenarioIn = el('textarea', {
      id: 'sf-scenario',
      value: state.scenario,
      placeholder: '例如：希望复刻某期刊的多面板图表结构并迁移到自己的实验数据，或导出可编辑 SVG / PDF 终稿。',
      required: true,
      maxLength: 800,
    });
    const channelSel = el(
      'select',
      { id: 'sf-channel', required: true },
      ...['email', 'wechat', 'feishu', 'github', 'other'].map(k =>
        el('option', { value: k, textContent: channelLabel(k), selected: state.channel === k }),
      ),
    );
    const contactIn = el('input', {
      id: 'sf-contact',
      type: state.channel === 'email' ? 'email' : 'text',
      value: state.contact,
      placeholder: channelPlaceholder(state.channel),
      required: true,
      maxLength: 120,
    });

    channelSel.addEventListener('change', () => {
      state.channel = channelSel.value;
      contactIn.type = state.channel === 'email' ? 'email' : 'text';
      contactIn.placeholder = channelPlaceholder(state.channel);
    });

    const fName = makeField('称呼 / 姓名', true, nameIn);
    const fRole = makeField('当前身份', true, roleSel);
    const fField = makeField('研究方向 / 学科', true, fieldIn);
    const fScenario = makeField('最期待测试的科研场景或痛点', true, scenarioIn);
    const fChannel = makeField('首选联系渠道', true, channelSel);
    const fContact = makeField('联系方式', true, contactIn);

    const chipsWrap = el(
      'div',
      { className: 'sf-chips' },
      ...TOOLS.map(tool => {
        const cb = el('input', {
          type: 'checkbox',
          value: tool,
          checked: state.tools.has(tool),
        });
        cb.addEventListener('change', () => {
          if (cb.checked) state.tools.add(tool);
          else state.tools.delete(tool);
        });
        return el('label', { className: 'sf-chip' }, cb, el('span', { textContent: tool }));
      }),
    );

    const toolsField = el(
      'div',
      { className: 'sf-field' },
      el('fieldset', {}, el('legend', { textContent: '常用科研绘图工具（可多选）' }), chipsWrap),
    );

    const consentCb = el('input', { type: 'checkbox', id: 'sf-consent', checked: state.consent });
    const consentErr = el('span', { className: 'sf-error', role: 'alert' });
    const consentWrap = el(
      'div',
      { className: 'sf-field' },
      el(
        'label',
        { className: 'sf-consent' },
        consentCb,
        el('span', { textContent: '我同意完形体实验室（GESTALT）仅将以上联系方式用于「寻星者测试计划」的内测邀请与回访沟通。' }),
      ),
      consentErr,
    );

    const submitBtn = el('button', {
      type: 'submit',
      className: 'btn-primary',
      textContent: '生成测试申请单',
    });

    const form = el(
      'form',
      { className: 'sf-form', noValidate: true },
      el('div', { className: 'sf-form-row' }, fName.wrap, fRole.wrap),
      fField.wrap,
      toolsField,
      fScenario.wrap,
      el('div', { className: 'sf-form-row' }, fChannel.wrap, fContact.wrap),
      consentWrap,
      el(
        'div',
        { className: 'sf-form-footer' },
        submitBtn,
        el('p', { className: 'sf-form-note', textContent: '外部在线问卷通道正在接入中，提交后可在本地复制申请摘要。' }),
      ),
    );

    const clearErr = pair => {
      pair.wrap.classList.remove('is-invalid');
      pair.err.textContent = '';
    };
    nameIn.addEventListener('input', () => clearErr(fName));
    roleSel.addEventListener('change', () => clearErr(fRole));
    fieldIn.addEventListener('input', () => clearErr(fField));
    scenarioIn.addEventListener('input', () => clearErr(fScenario));
    contactIn.addEventListener('input', () => clearErr(fContact));
    consentCb.addEventListener('change', () => { consentErr.textContent = ''; });

    form.addEventListener('submit', e => {
      e.preventDefault();
      state.name = nameIn.value.trim();
      state.role = roleSel.value;
      state.field = fieldIn.value.trim();
      state.scenario = scenarioIn.value.trim();
      state.channel = channelSel.value;
      state.contact = contactIn.value.trim();
      state.consent = consentCb.checked;

      let firstBad = null;
      const fail = (pair, input, msg) => {
        pair.wrap.classList.add('is-invalid');
        pair.err.textContent = msg;
        if (!firstBad) firstBad = input;
      };

      if (!state.name) fail(fName, nameIn, '请填写您的称呼或姓名。');
      if (!state.role) fail(fRole, roleSel, '请选择当前身份。');
      if (!state.field) fail(fField, fieldIn, '请填写主要研究方向或学科。');
      if (!state.scenario) fail(fScenario, scenarioIn, '请简要描述您希望测试的科研场景。');
      if (!state.contact) {
        fail(fContact, contactIn, '请填写有效的联系方式。');
      } else if (state.channel === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.contact)) {
        fail(fContact, contactIn, '邮箱格式不正确，请检查后重试。');
      }
      if (!state.consent) {
        consentErr.textContent = '请先确认联系方式使用说明。';
        if (!firstBad) firstBad = consentCb;
      }

      if (firstBad) {
        firstBad.focus();
        return;
      }
      renderSummary();
    });

    host.replaceChildren(form);
  }

  function buildSummaryText() {
    const toolList = state.tools.size ? [...state.tools].join(' / ') : '未填写';
    return [
      '【寻星者测试计划 · 早期测试申请】',
      `称呼：${state.name}`,
      `身份：${state.role}`,
      `研究方向：${state.field}`,
      `常用工具：${toolList}`,
      `联系渠道：${channelLabel(state.channel)}`,
      `联系方式：${state.contact}`,
      `测试场景与痛点：${state.scenario}`,
    ].join('\n');
  }

  function renderSummary() {
    const text = buildSummaryText();
    const copyBtn = el('button', {
      type: 'button',
      className: 'btn-primary',
      textContent: '复制申请摘要',
    });
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = '已复制到剪贴板';
        window.setTimeout(() => { copyBtn.textContent = '复制申请摘要'; }, 2000);
      } catch {
        copyBtn.textContent = '请手动选中下方文本复制';
      }
    });

    const dlBtn = el('button', {
      type: 'button',
      className: 'btn-ghost',
      textContent: '保存为 TXT',
    });
    dlBtn.addEventListener('click', () => {
      const blob = new Blob([text + '\n'], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = el('a', { href: url, download: 'gestalt-starfinder-application.txt' });
      document.body.append(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });

    const mailBtn = cfg.contactEmail
      ? el('a', {
          className: 'btn-ghost',
          href: `mailto:${encodeURIComponent(cfg.contactEmail)}?subject=${encodeURIComponent('寻星者测试计划申请 - ' + state.name)}&body=${encodeURIComponent(text)}`,
          textContent: '通过邮件发送',
        })
      : null;

    const editBtn = el('button', {
      type: 'button',
      className: 'btn-link',
      textContent: '返回修改',
    });
    editBtn.addEventListener('click', renderForm);

    const view = el(
      'div',
      { className: 'sf-result', role: 'status' },
      el('h3', { textContent: '申请摘要已整理完成（尚未自动上传）' }),
      el('p', {
        textContent: '当前站点的外部在线问卷链接尚未接入，本页面不会将您的联系方式上传或公开。请先复制或保存以下摘要，以便发送给完形体实验室（GESTALT）联系人或在问卷上线后直接粘贴提交。',
      }),
      el('pre', { className: 'sf-summary-box', textContent: text }),
      el('div', { className: 'sf-result-actions' }, copyBtn, dlBtn, mailBtn, editBtn),
    );
    host.replaceChildren(view);
    copyBtn.focus();
  }

  renderForm();
})();
