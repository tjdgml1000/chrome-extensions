/**
 * YT Note — UI strings (한국어 / English).
 * Popup UI language can be switched with the 한/EN toggle; manifest name/description
 * use Chrome's _locales (ko default, en fallback).
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.YTNoteI18n = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var STRINGS = {
    ko: {
      appName: 'YT Note',
      tagline: '유튜브 자막 → 마크다운 노트',

      loading: '영상에서 자막을 추출하는 중…',
      loadingDetail: '자막 트랙을 확인하고 있어요',

      notYoutube_title: '유튜브 영상 페이지가 아니에요',
      notYoutube_desc: 'youtube.com/watch?v=… 페이지를 연 뒤 다시 시도해 주세요.',
      noCaptions_title: '자막을 찾을 수 없어요',
      noCaptions_desc: '이 영상에는 수동·자동 자막이 없거나 자막 패널을 열 수 없어요. 자막이 있는 다른 영상에서 사용해 보세요.',
      error_title: '추출에 실패했어요',
      error_desc: '유튜브 페이지를 새로고침한 뒤 다시 시도해 주세요.',
      retry: '다시 시도',

      source_manual: '수동 자막',
      source_auto: '자동 자막',
      source_panel: '자막 패널',
      tracksLabel: '자막 언어',
      optionsTitle: '내보내기 옵션',
      timestampsLabel: '타임스탬프 포함',
      timestampsHint: '각 줄 앞에 [분:초] 표시',
      promptLabel: 'AI 요약 프롬프트 헤더',
      promptHint: 'ChatGPT·Claude에 붙여넣을 요약 지시문 추가',

      statChars: '글자',
      statWords: '단어',
      statLines: '줄',
      statRead: '읽는 시간',
      readTimeSec: '{n}초',
      readTimeMin: '{n}분',

      previewLabel: '미리보기 (Markdown)',
      refreshBtn: '영상에서 다시 추출',

      copyBtn: 'Markdown 복사',
      copyBtnDone: '복사됨 ✓',
      downloadBtn: '.md 다운로드',

      toastCopied: 'Markdown을 클립보드에 복사했어요',
      toastCopyFailed: '복사에 실패했어요. 미리보기 글을 직접 선택해 복사해 주세요.',
      toastDownloaded: '.md 파일을 저장했어요',

      proTitle: 'Pro 기능 미리보기',
      proDesc: '출시 예정 — 지금은 모든 기능을 무료로 써 볼 수 있어요.',
      pro_batch: '재생목록 일괄 내보내기',
      pro_notion: 'Notion 페이지로 내보내기',
      pro_ai: 'AI 요약 원클릭 전송',
      pro_obsidian: 'Obsidian 볼트 자동 저장',
      proSoonToast: '「{name}」은 Pro 출시 예정 기능이에요. 지금은 무료 기능을 모두 써 보세요!',

      theme_system: '테마: 시스템 설정',
      theme_light: '테마: 라이트',
      theme_dark: '테마: 다크',
      themeToggleTitle: '테마 바꾸기',
      langToggleTitle: '언어 바꾸기 (한국어 ↔ English)',
      demoBanner: '데모 미리보기'
    },

    en: {
      appName: 'YT Note',
      tagline: 'YouTube captions → Markdown notes',

      loading: 'Extracting captions…',
      loadingDetail: 'Checking caption tracks',

      notYoutube_title: 'Not a YouTube video page',
      notYoutube_desc: 'Open a youtube.com/watch?v=… page and try again.',
      noCaptions_title: 'No captions found',
      noCaptions_desc: 'This video has no manual or auto-generated captions, or the transcript panel could not be opened. Try a video that has captions.',
      error_title: 'Extraction failed',
      error_desc: 'Refresh the YouTube page and try again.',
      retry: 'Try again',

      source_manual: 'Manual captions',
      source_auto: 'Auto captions',
      source_panel: 'Transcript panel',
      tracksLabel: 'Caption language',
      optionsTitle: 'Export options',
      timestampsLabel: 'Include timestamps',
      timestampsHint: 'Prefix each line with [m:ss]',
      promptLabel: 'AI summary prompt header',
      promptHint: 'Adds an instruction block for ChatGPT / Claude',

      statChars: 'Chars',
      statWords: 'Words',
      statLines: 'Lines',
      statRead: 'Read time',
      readTimeSec: '{n}s',
      readTimeMin: '{n} min',

      previewLabel: 'Preview (Markdown)',
      refreshBtn: 'Extract again from the video',

      copyBtn: 'Copy Markdown',
      copyBtnDone: 'Copied ✓',
      downloadBtn: '.md Download',

      toastCopied: 'Markdown copied to clipboard',
      toastCopyFailed: 'Copy failed. Select the preview text and copy it manually.',
      toastDownloaded: 'Saved the .md file',

      proTitle: 'Pro features (preview)',
      proDesc: 'Coming soon — every feature is free to try today.',
      pro_batch: 'Batch export playlists',
      pro_notion: 'Export to Notion page',
      pro_ai: 'One-click AI summary',
      pro_obsidian: 'Auto-save to Obsidian vault',
      proSoonToast: '"{name}" is coming in Pro. Enjoy all the free features today!',

      theme_system: 'Theme: System',
      theme_light: 'Theme: Light',
      theme_dark: 'Theme: Dark',
      themeToggleTitle: 'Change theme',
      langToggleTitle: 'Switch language (한국어 ↔ English)',
      demoBanner: 'Demo preview'
    }
  };

  function normalizeLang(value) {
    return /^en/i.test(String(value || '')) ? 'en' : 'ko';
  }

  function t(lang, key, vars) {
    var table = STRINGS[normalizeLang(lang)] || STRINGS.ko;
    var str = table[key];
    if (str == null) str = STRINGS.ko[key];
    if (str == null) return key;
    if (vars) {
      for (var k in vars) {
        if (Object.prototype.hasOwnProperty.call(vars, k)) {
          str = str.split('{' + k + '}').join(String(vars[k]));
        }
      }
    }
    return str;
  }

  return {
    STRINGS: STRINGS,
    LANGS: ['ko', 'en'],
    normalizeLang: normalizeLang,
    t: t
  };
});
