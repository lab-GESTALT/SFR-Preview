'use strict';

/**
 * 「寻星者测试计划」外部问卷配置
 *
 * 使用方式：
 * 1. 如需站内直接嵌入外部问卷（推荐 Tally / 飞书问卷 / 腾讯问卷嵌入地址），填入 embedUrl 与 externalUrl。
 * 2. 如仅需跳转外部问卷页面，只填写 externalUrl 即可。
 * 3. 若两者均留空，页面将展示完整的站内预填问卷，校验后生成可一键复制/导出的申请摘要。
 */
window.STARFINDER_FORM = {
  externalUrl: 'https://wj.qq.com/s2/28997370/hmqq/',
  embedUrl: 'https://wj.qq.com/s2/28997370/hmqq/',
  embedHeight: 920,
  platformName: '腾讯问卷',
  estimatedTime: '约 2 分钟',
  contactEmail: '',
};
