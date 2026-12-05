import type { SeverityLevel } from '../types/analysis';

export interface CopyBundle {
  navLiveCheck: string;
  navHowItWorks: string;
  navPrivacy: string;
  navGuide: string;
  menuOpen: string;
  menuClose: string;

  islandReady: string;
  islandListening: string;
  islandChecking: string;
  islandPause: string;
  islandSafe: string;
  islandCaution: string;
  islandHigh: string;
  islandExpandedHint: string;

  heroLine1: string;
  heroLine2Italic: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;

  bridgeEyebrow: string;
  bridgeA: string;
  bridgeBItalic: string;
  bridgeC: string;

  podEyebrow: string;
  podHeadingA: string;
  podHeadingBItalic: string;
  podHeadingCFaded: string;
  podTabLabel: string;

  pillar1Eyebrow: string;
  pillar1Title: string;
  pillar1Desc: string;
  pillar1Link: string;
  pillar2Eyebrow: string;
  pillar2Title: string;
  pillar2Desc: string;
  pillar2Link: string;
  pillar3Eyebrow: string;
  pillar3Title: string;
  pillar3Desc: string;
  pillar3Link: string;

  tabWrite: string;
  tabVoice: string;
  tabMedia: string;

  composerLabel: string;
  composerPlaceholder: string;
  presetsHeading: string;
  attachLabel: string;
  uploadImage: string;
  uploadAudio: string;
  uploadVideo: string;
  uploadText: string;
  dropzoneHint: string;
  voiceStudioTitle: string;
  voiceStudioSub: string;
  recordStart: string;
  recordStop: string;
  recordingLive: string;
  micDenied: string;
  videoExtracting: string;
  clearBtn: string;
  analyzeBtn: string;
  analyzingBtn: string;
  emptyInputError: string;
  attachmentRemove: string;
  videoFramesLabel: string;

  idleBadge: string;
  idleTag: string;
  idleTitle: string;
  idleSubtitle: string;
  idleFootnote: string;

  checkingHeading: string;
  checkingSub: string;
  step1Label: string;
  step2Label: string;
  step3Label: string;

  severityBadge: Record<SeverityLevel, string>;
  previewModeTag: string;
  liveAiTag: string;
  scoreLabel: string;
  speakBtn: string;
  stopSpeakBtn: string;
  ttsUnsupported: string;
  pauseCardTitle: string;
  pauseBtn: string;
  resumeBtn: string;
  resetBtn: string;
  reasonsTitle: string;
  gateLabel: string;
  gateTitle: string;
  holdConfirmBtn: string;
  holdConfirmDone: string;
  holdConfirmHint: string;
  copySummaryBtn: string;
  copiedBtn: string;
  openDrawerBtn: string;
  openFocusBtn: string;
  inspectTechBtn: string;

  channelHeadingA: string;
  channelHeadingBItalic: string;
  channelHeadingCFaded: string;

  skyEyebrow: string;
  guideTitle: string;
  guideSubtitle: string;

  trustHeadingA: string;
  trustHeadingBItalic: string;
  trustSub: string;
  trustLink: string;
  trustCol1Title: string;
  trustCol1Bullets: string[];
  trustCol2Title: string;
  trustCol2Bullets: string[];
  trustCol3Title: string;
  trustCol3Bullets: string[];
  privacyLockedHint: string;

  drawerTitle: string;
  drawerSubtitle: string;
  drawerStepOf: string;
  drawerPrev: string;
  drawerNext: string;
  drawerDone: string;
  drawerCompletedBanner: string;

  focusExitBtn: string;
  focusHeading: string;

  techTitle: string;
  techSubtitle: string;
  techModel: string;
  techLatency: string;
  techInputMode: string;
  techHash: string;
  techReasoning: string;
  closeBtn: string;

  ctaTopA: string;
  ctaTopBItalic: string;
  ctaBigA: string;
  ctaBigBItalic: string;
  ctaBtn: string;

  stickyItems: Array<{
    navLabel: string;
    eyebrow: string;
    titleA: string;
    titleBItalic: string;
    desc: string;
    badge: string;
  }>;

  galaxyEyebrow: string;
  galaxyTitleA: string;
  galaxyTitleBItalic: string;
  galaxyBtn: string;

  storiesEyebrow: string;
  storiesHeadingA: string;
  storiesHeadingBItalic: string;
  storyPrevLabel: string;
  storyNextLabel: string;
  stories: Array<{
    quote: string;
    name: string;
    role: string;
    tag: string;
  }>;

  footerHeading: string;
  footerSub: string;
  footerNote: string;
}

export const COPY: CopyBundle = {
  navLiveCheck: 'Live check',
  navHowItWorks: 'How it works',
  navPrivacy: 'Privacy',
  navGuide: 'Guidance',
  menuOpen: 'Open menu',
  menuClose: 'Close menu',

  islandReady: 'Ready to check · No sign-up',
  islandListening: 'Listening live',
  islandChecking: 'Checking carefully...',
  islandPause: 'Calm pause active',
  islandSafe: 'Looks safe',
  islandCaution: 'Needs careful review',
  islandHigh: 'Pause · High attention',
  islandExpandedHint: 'Everything stays private to this browser session unless you copy or share it.',

  heroLine1: 'Break the panic',
  heroLine2Italic: 'before you act.',
  heroSubtitle:
    'Calm Shield checks calls, texts, screenshots, and video in one calm place—exposing fake urgency and AI hooks before money or data moves.',
  heroPrimaryCta: 'Start live check',
  heroSecondaryCta: 'Try 1-tap sample',

  bridgeEyebrow: 'BUILT TO BREAK SCAM HOOKS & PANIC',
  bridgeA: 'Panic breaks the moment you pause,',
  bridgeBItalic: 'spot every hook tactic clearly,',
  bridgeC: 'and verify safely.',

  podEyebrow: 'LIVE HOOK CHECK',
  podHeadingA: 'Spot the hook.',
  podHeadingBItalic: 'Pause before',
  podHeadingCFaded: 'acting.',
  podTabLabel: 'Live Hook Shield',

  pillar1Eyebrow: '01 · INPUT',
  pillar1Title: 'Capture the hook in seconds',
  pillar1Desc: 'Paste a chat, put a live call on speaker, or drop screenshots and video clips—no login or tech setup needed.',
  pillar1Link: 'Open input studio',
  pillar2Eyebrow: '02 · SIGNALS',
  pillar2Title: 'Exposes hook tactics fast',
  pillar2Desc: 'Spots fake officials, AI voices, deadlines, and secrecy pressure—explaining every cue in plain, calm words.',
  pillar2Link: 'Try sample check',
  pillar3Eyebrow: '03 · CONTROL',
  pillar3Title: 'Breaks urgency & rush',
  pillar3Desc: 'A 90s calm timer, Hold-to-Confirm gate, and polite exit lines stop stay-on-line panic before money or data moves.',
  pillar3Link: 'See privacy controls',

  tabWrite: 'Message',
  tabVoice: 'Live Voice',
  tabMedia: 'Upload',

  composerLabel: 'Share the call or message',
  composerPlaceholder: 'Paste the message, describe the call/threat, or tap a hook sample below...',
  presetsHeading: 'Try a 1-tap sample:',
  attachLabel: 'Attach screenshot, audio, video, or text',
  uploadImage: 'Image',
  uploadAudio: 'Audio',
  uploadVideo: 'Video',
  uploadText: 'Text File',
  dropzoneHint: 'Drag & drop any screenshot, audio, video, or text file here',
  voiceStudioTitle: 'Speak or put the call on speaker',
  voiceStudioSub: 'Record live audio right in your browser—no typing needed.',
  recordStart: 'Tap to Record Voice',
  recordStop: 'Stop Recording',
  recordingLive: 'Listening live',
  micDenied: 'Microphone permission was blocked. Allow mic access or switch to Upload.',
  videoExtracting: 'Reading frames...',
  clearBtn: 'Clear',
  analyzeBtn: 'Check Now',
  analyzingBtn: 'Checking...',
  emptyInputError: 'Type a message, record voice, or attach a file before checking.',
  attachmentRemove: 'Remove attachment',
  videoFramesLabel: 'frames',

  idleBadge: 'Status',
  idleTag: 'Ready',
  idleTitle: 'Calm step-by-step review',
  idleSubtitle: 'Your verdict, hook tactics, exit lines, and calm pause gate appear right here once checked.',
  idleFootnote: 'Tap a sample on the left or share your own input.',

  checkingHeading: 'Reviewing what you shared',
  checkingSub: 'Taking a calm, careful look at every signal...',
  step1Label: 'Reading text, voice, or visual content',
  step2Label: 'Checking pressure tactics & consistency',
  step3Label: 'Preparing clear next steps for you',

  severityBadge: {
    safe: 'Looks Safe',
    caution: 'Review Carefully',
    high: 'Pause · Action Needed',
  },
  previewModeTag: 'Offline Safety Engine',
  liveAiTag: 'Live Gemini AI',
  scoreLabel: 'Attention',
  speakBtn: 'Read Aloud',
  stopSpeakBtn: 'Stop',
  ttsUnsupported: "Read Aloud isn't available in this browser",
  pauseCardTitle: 'Calm Pause Timer',
  pauseBtn: 'Pause',
  resumeBtn: 'Resume',
  resetBtn: 'Reset',
  reasonsTitle: 'What stood out',
  gateLabel: 'Needs your OK',
  gateTitle: 'Confirm you have paused before taking any step',
  holdConfirmBtn: 'Hold 1.2s to Confirm Pause',
  holdConfirmDone: 'Paused & Confirmed',
  holdConfirmHint: 'Press and hold briefly—prevents accidental rushed taps.',
  copySummaryBtn: 'Copy Summary',
  copiedBtn: 'Copied',
  openDrawerBtn: 'Guided Steps',
  openFocusBtn: 'Focus Screen',
  inspectTechBtn: 'Inspect Technical Details',

  channelHeadingA: 'One calm workspace,',
  channelHeadingBItalic: 'every channel,',
  channelHeadingCFaded: 'clear answers',

  skyEyebrow: 'HOW IT PROTECTS YOU',
  guideTitle: 'Questions people ask when rushed',
  guideSubtitle: 'Plain answers without technical clutter.',

  trustHeadingA: 'Built to stay private,',
  trustHeadingBItalic: 'by design',
  trustSub: 'Transparent controls let anyone see what this session inspects—and what stays strictly off-limits on your device.',
  trustLink: 'Jump to live check',
  trustCol1Title: 'Session-only inspection',
  trustCol1Bullets: [
    'No account or sign-up wall',
    'Inputs clear on reset',
    'Works on mobile & desktop',
  ],
  trustCol2Title: 'Zero silent background access',
  trustCol2Bullets: [
    'Device contacts stay untouched',
    'Private photos never scanned',
    'Explicit mic & file consent',
  ],
  trustCol3Title: 'Verifiable integrity',
  trustCol3Bullets: [
    'Real SHA-256 payload hashing',
    'Human-in-the-loop pause gate',
    'Calm English voice read-aloud',
  ],
  privacyLockedHint: 'Locked off',

  drawerTitle: 'Guided Next Steps',
  drawerSubtitle: 'Take one calm step at a time.',
  drawerStepOf: 'Step',
  drawerPrev: 'Back',
  drawerNext: 'Next Step',
  drawerDone: 'Mark Complete',
  drawerCompletedBanner: 'All guided steps reviewed. Take your time and verify independently.',

  focusExitBtn: 'Exit Focus View',
  focusHeading: 'Breathe. Do not rush.',

  techTitle: 'Technical & Verification Details',
  techSubtitle: 'Tucked away from the main screen to keep everyday users calm.',
  techModel: 'Model Engine',
  techLatency: 'Response Time',
  techInputMode: 'Input Channels',
  techHash: 'Payload SHA-256',
  techReasoning: 'Structured Reasoning',
  closeBtn: 'Close',

  ctaTopA: 'The safest move isn’t',
  ctaTopBItalic: 'reacting fast.',
  ctaBigA: 'It’s pausing',
  ctaBigBItalic: 'first.',
  ctaBtn: 'Start live check',

  stickyItems: [
    {
      navLabel: 'Built for stressed moments',
      eyebrow: '01 · CALM FIRST',
      titleA: 'Designed for people who feel',
      titleBItalic: 'rushed or unsure',
      desc: 'No complex dashboards or login screens. Big readable controls, calm language, and voice playback help anyone act with clarity.',
      badge: 'Zero login friction',
    },
    {
      navLabel: 'Every signal in plain words',
      eyebrow: '02 · TRANSPARENT REASONING',
      titleA: 'Understands text, voice, and',
      titleBItalic: 'visual evidence together',
      desc: 'Pairs Gemini multimodal inspection with plain-language explanations—while keeping routine messages calm with balanced safe checks.',
      badge: 'Multimodal check',
    },
    {
      navLabel: 'Human control by default',
      eyebrow: '03 · PAUSE GATE',
      titleA: 'Protects your pace without',
      titleBItalic: 'locking you out',
      desc: 'A built-in cooling timer, Hold-to-Confirm gate, and guided next-step drawer prevent irreversible mistakes under urgency.',
      badge: 'Hold 1.2s safety lock',
    },
  ],

  galaxyEyebrow: 'CAPABILITIES',
  galaxyTitleA: 'Connect every signal into',
  galaxyTitleBItalic: 'one calm shield.',
  galaxyBtn: 'Open live check',

  storiesEyebrow: 'REAL-WORLD FLOWS',
  storiesHeadingA: 'Built for the moments that',
  storiesHeadingBItalic: 'matter most',
  storyPrevLabel: 'Previous story',
  storyNextLabel: 'Next story',
  stories: [
    {
      quote:
        '“When someone is panicking on a live call, they cannot decode technical charts. One giant Voice button and a calm 90-second pause changes everything.”',
      name: 'Everyday User Flow',
      role: 'Zero-Jargon Mobile Triage',
      tag: 'VOICE + PAUSE',
    },
    {
      quote:
        '“Hearing the verdict and exact next steps read back slowly in plain English makes this genuinely usable for parents and elders.”',
      name: 'Voice-First Accessibility',
      role: 'Plain English Read-Aloud',
      tag: 'READ-ALOUD',
    },
    {
      quote:
        '“Keeping the surface calm for families while tucking SHA-256 verification and model reasoning one tap away gives both empathy and engineering rigor.”',
      name: 'Reviewer & Jury View',
      role: 'Verifiable Proof Layer',
      tag: 'SHA-256 PROOF',
    },
  ],

  footerHeading: 'Calm clarity when a moment feels',
  footerSub: 'rushed.',
  footerNote: 'Calm Shield - Fraud Shield (Stage 02: The Hook)',
};
