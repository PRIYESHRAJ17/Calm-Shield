import type { LanguageCode, SeverityLevel } from '../types/analysis';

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

export const COPY: Record<LanguageCode, CopyBundle> = {
  en: {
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

    heroLine1: 'Pause and check',
    heroLine2Italic: 'before you act.',
    heroSubtitle:
      'Calm Shield brings voice, text, screenshots, and video into one calm place—so anyone under pressure can verify clearly in seconds.',
    heroPrimaryCta: 'Start live check',
    heroSecondaryCta: 'Try 1-tap sample',

    bridgeEyebrow: 'DESIGNED FOR HIGH-PRESSURE MOMENTS',
    bridgeA: 'Clarity starts the moment you pause,',
    bridgeBItalic: 'review every signal together,',
    bridgeC: 'and choose calmly.',

    podEyebrow: 'LIVE WORKSPACE',
    podHeadingA: 'Check clearly.',
    podHeadingBItalic: 'Pause before',
    podHeadingCFaded: 'acting.',
    podTabLabel: 'Live Triage Pod',

    pillar1Eyebrow: '01 · INPUT',
    pillar1Title: 'Multimodal capture in seconds',
    pillar1Desc: 'Paste any message, place a call on speaker, or attach screenshots and video clips with zero technical setup.',
    pillar1Link: 'Open input studio',
    pillar2Eyebrow: '02 · SIGNALS',
    pillar2Title: 'Plain-language reasoning',
    pillar2Desc: 'Reads urgency cues, tone, and visual evidence together—explaining what stood out without confusing jargon.',
    pillar2Link: 'Try sample check',
    pillar3Eyebrow: '03 · CONTROL',
    pillar3Title: 'You decide every step',
    pillar3Desc: 'A calm pause timer and Hold-to-Confirm gate protect you from rushed decisions while keeping technical proof one tap away.',
    pillar3Link: 'See privacy controls',

    tabWrite: 'Message',
    tabVoice: 'Live Voice',
    tabMedia: 'Upload',

    composerLabel: 'Share what you received',
    composerPlaceholder: 'Paste text, describe what someone asked you to do, or tap a sample below...',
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
    idleSubtitle: 'Your verdict, signal breakdown, and pause gate appear right here the moment you run a check.',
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
    previewModeTag: 'Template Preview',
    liveAiTag: 'Live Gemini AI',
    scoreLabel: 'Attention',
    speakBtn: 'Read Aloud',
    stopSpeakBtn: 'Stop',
    ttsUnsupported: 'Voice read-aloud is not supported in this browser.',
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
      'Bilingual voice read-aloud',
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
          '“Being able to speak in Hinglish or Hindi and hear the verdict read right back aloud makes this genuinely usable for parents and elders.”',
        name: 'Bilingual Accessibility',
        role: 'English · Hinglish · हिंदी',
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
    footerNote: 'Calm Shield Template · Multilingual Multimodal AI Triage',
  },
  hinglish: {
    navLiveCheck: 'Live check',
    navHowItWorks: 'Kaise kaam karta hai',
    navPrivacy: 'Privacy',
    navGuide: 'Sawaal',
    menuOpen: 'Menu kholein',
    menuClose: 'Menu band karein',

    islandReady: 'Check ke liye ready · No login',
    islandListening: 'Awaaz sun rahe hain',
    islandChecking: 'Dhyan se check ho raha...',
    islandPause: 'Calm pause chalu hai',
    islandSafe: 'Safe lag raha hai',
    islandCaution: 'Dhyan se verify karein',
    islandHigh: 'Rukiye · Dhyan Zaroori',
    islandExpandedHint: 'Data sirf abhi ke session mein rehta hai jab tak aap khud copy ya share na karein.',

    heroLine1: 'Rukiye aur jaanchein',
    heroLine2Italic: 'kadam uthane se pehle.',
    heroSubtitle:
      'Calm Shield awaaz, text, screenshot aur video ko ek shant jagah laata hai—taaki mushkil waqt mein koi bhi seconds mein sahi jaanch sake.',
    heroPrimaryCta: 'Live check shuru karein',
    heroSecondaryCta: '1-tap sample dekhein',

    bridgeEyebrow: 'MUSHKIL WAQT KE LIYE BANAYA GAYA',
    bridgeA: 'Saaf samajh tab shuru hoti hai jab aap rukein,',
    bridgeBItalic: 'har sanket saath dekhein,',
    bridgeC: 'aur shanti se chunein.',

    podEyebrow: 'LIVE WORKSPACE',
    podHeadingA: 'Saaf dekhein.',
    podHeadingBItalic: 'Ruk kar',
    podHeadingCFaded: 'faisla karein.',
    podTabLabel: 'Live Triage Pod',

    pillar1Eyebrow: '01 · INPUT',
    pillar1Title: 'Har medium seconds mein',
    pillar1Desc: 'Message paste karein, call speaker par rakhein, ya screenshot aur video clip bina jhanjhat lagayein.',
    pillar1Link: 'Input studio kholein',
    pillar2Eyebrow: '02 · SIGNALS',
    pillar2Title: 'Aasan bhasha mein wajah',
    pillar2Desc: 'Jaldbaazi, tone aur visual sanketon ko saath check karke seedhe shabdon mein batata hai.',
    pillar2Link: 'Sample test karein',
    pillar3Eyebrow: '03 · CONTROL',
    pillar3Title: 'Faisla aapke haath mein',
    pillar3Desc: 'Calm pause timer aur Hold-to-Confirm gate aapko galat tap se bachata hai aur technical proof alag rakhta hai.',
    pillar3Link: 'Privacy controls dekhein',

    tabWrite: 'Likhein',
    tabVoice: 'Live Awaaz',
    tabMedia: 'Files',

    composerLabel: 'Jo mila hai share karein',
    composerPlaceholder: 'Message paste karein, kya hua likhein, ya neeche sample tap karein...',
    presetsHeading: '1-tap sample chalayein:',
    attachLabel: 'Screenshot, audio, video ya text lagayein',
    uploadImage: 'Photo',
    uploadAudio: 'Audio',
    uploadVideo: 'Video',
    uploadText: 'Text File',
    dropzoneHint: 'Screenshot, audio, video ya text file yahan drop karein',
    voiceStudioTitle: 'Bolein ya call speaker par rakhein',
    voiceStudioSub: 'Seedha browser mein awaaz record karein—typing ki zaroorat nahi.',
    recordStart: 'Awaaz Record Karein',
    recordStop: 'Recording Rokein',
    recordingLive: 'Live sun rahe hain',
    micDenied: 'Mic permission block hai. Allow karein ya Files tab use karein.',
    videoExtracting: 'Frames padh rahe...',
    clearBtn: 'Saaf Karein',
    analyzeBtn: 'Abhi Check Karein',
    analyzingBtn: 'Check Ho Raha...',
    emptyInputError: 'Check karne se pehle message likhein, awaaz record karein, ya file lagayein.',
    attachmentRemove: 'File hatayein',
    videoFramesLabel: 'frames',

    idleBadge: 'Status',
    idleTag: 'Ready',
    idleTitle: 'Shant step-by-step jaanch',
    idleSubtitle: 'Check chalate hi verdict, signal breakdown aur calm pause gate yahin dikhega.',
    idleFootnote: 'Left par sample tap karein ya apna input daalein.',

    checkingHeading: 'Aapki jaankari check ho rahi hai',
    checkingSub: 'Har signal ko shanti aur dhyan se dekha ja raha hai...',
    step1Label: 'Text, awaaz ya photo padh rahe hain',
    step2Label: 'Pressure tactics aur consistency check ho rahi hai',
    step3Label: 'Aapke liye aage ke aasan kadam taiyar ho rahe hain',

    severityBadge: {
      safe: 'Safe Lag Raha Hai',
      caution: 'Dhyan Se Check Karein',
      high: 'Rukiye · Dhyan Zaroori',
    },
    previewModeTag: 'Template Preview',
    liveAiTag: 'Live Gemini AI',
    scoreLabel: 'Attention',
    speakBtn: 'Bolkar Sunein',
    stopSpeakBtn: 'Rokein',
    ttsUnsupported: 'Is browser mein voice read-aloud support nahi hai.',
    pauseCardTitle: 'Calm Pause Timer',
    pauseBtn: 'Rokein',
    resumeBtn: 'Chalayein',
    resetBtn: 'Reset',
    reasonsTitle: 'Kya khaas dikha',
    gateLabel: 'Aapki Manzoori Zaroori',
    gateTitle: 'Confirm karein ki aapne aage badhne se pehle pause liya hai',
    holdConfirmBtn: '1.2s Dabaye Rakhein Confirm Ke Liye',
    holdConfirmDone: 'Pause Confirm Ho Gaya',
    holdConfirmHint: 'Thodi der dabaye rakhein—taaki ghabrahat mein galat tap na ho.',
    copySummaryBtn: 'Summary Copy',
    copiedBtn: 'Copy Ho Gaya',
    openDrawerBtn: 'Guided Steps',
    openFocusBtn: 'Focus Screen',
    inspectTechBtn: 'Technical Details Dekhein',

    channelHeadingA: 'Ek shant workspace,',
    channelHeadingBItalic: 'har zariya,',
    channelHeadingCFaded: 'saaf jawab',

    skyEyebrow: 'YEH KAISE BACHATA HAI',
    guideTitle: 'Jaldi baazi ke waqt aam sawaal',
    guideSubtitle: 'Bina mushkil shabdon ke seedhe jawab.',

    trustHeadingA: 'Default roop se private,',
    trustHeadingBItalic: 'shuru se',
    trustSub: 'Saaf controls dikhate hain ki session kya check karta hai aur aapke device par kya hamesha band rehta hai.',
    trustLink: 'Live check par jaayein',
    trustCol1Title: 'Sirf is session ki jaanch',
    trustCol1Bullets: [
      'Koi login ya account nahi',
      'Reset par sab saaf',
      'Mobile aur desktop par tez',
    ],
    trustCol2Title: 'Background access bilkul band',
    trustCol2Bullets: [
      'Contacts kabhi nahi dekhe jaate',
      'Private photos hamesha safe',
      'Sirf aapke upload ki permission',
    ],
    trustCol3Title: 'Verified bharosa',
    trustCol3Bullets: [
      'Real SHA-256 payload hash',
      'Human-in-the-loop pause gate',
      'Hindi & English bolkar madad',
    ],
    privacyLockedHint: 'Band hai',

    drawerTitle: 'Aage Ke Aasan Kadam',
    drawerSubtitle: 'Ek waqt mein sirf ek shant kadam uthayein.',
    drawerStepOf: 'Kadam',
    drawerPrev: 'Peeche',
    drawerNext: 'Agla Kadam',
    drawerDone: 'Poora Hua',
    drawerCompletedBanner: 'Saare steps dekh liye gaye. Aaram se alag zariye se verify karein.',

    focusExitBtn: 'Focus View Band Karein',
    focusHeading: 'Gahri saans lein. Jaldi na karein.',

    techTitle: 'Technical & Verification Details',
    techSubtitle: 'Main screen ko saaf rakhne ke liye alag dialog mein rakha gaya hai.',
    techModel: 'Model Engine',
    techLatency: 'Response Time',
    techInputMode: 'Input Channels',
    techHash: 'Payload SHA-256',
    techReasoning: 'Structured Reasoning',
    closeBtn: 'Band Karein',

    ctaTopA: 'Sabse safe kadam tez',
    ctaTopBItalic: 'bhaagna nahi.',
    ctaBigA: 'Pehle ruk kar',
    ctaBigBItalic: 'sochna hai.',
    ctaBtn: 'Live check shuru karein',

    stickyItems: [
      {
        navLabel: 'Tanaav ke waqt ke liye',
        eyebrow: '01 · CALM FIRST',
        titleA: 'Un logon ke liye jo',
        titleBItalic: 'ghabraaye hue hain',
        desc: 'Koi mushkil dashboard ya login screen nahi. Bade buttons, aasan bhasha aur awaaz mein madad har kisi ko saaf raasta dikhati hai.',
        badge: 'Zero login friction',
      },
      {
        navLabel: 'Har sanket aasan bhasha mein',
        eyebrow: '02 · CLEAR REASONING',
        titleA: 'Text, awaaz aur visual',
        titleBItalic: 'sab kuch saath samjhe',
        desc: 'Multimodal AI har sanket ko milakar aasan bhasha mein wajah samjhata hai—aur normal messages ko safe rakhta hai.',
        badge: 'Multimodal check',
      },
      {
        navLabel: 'Control hamesha aapke paas',
        eyebrow: '03 · PAUSE GATE',
        titleA: 'Jaldbaazi roke bina',
        titleBItalic: 'aapko lock kiye',
        desc: 'Built-in pause timer, Hold-to-Confirm gate aur step-by-step guided drawer ghabrahat mein galat tap hone se bachate hain.',
        badge: 'Hold 1.2s safety lock',
      },
    ],

    galaxyEyebrow: 'CAPABILITIES',
    galaxyTitleA: 'Har medium ko jodein',
    galaxyTitleBItalic: 'ek shant shield mein.',
    galaxyBtn: 'Live check kholein',

    storiesEyebrow: 'REAL-WORLD FLOWS',
    storiesHeadingA: 'Un palon ke liye jab',
    storiesHeadingBItalic: 'madad sabse zaroori ho',
    storyPrevLabel: 'Pichli kahani',
    storyNextLabel: 'Agli kahani',
    stories: [
      {
        quote:
          '“Jab koi live call par ghabraaya hota hai, woh technical charts nahi padh sakta. Ek bada Voice button aur 90-second ka calm pause poori situation badal deta hai.”',
        name: 'Aam User Experience',
        role: 'Zero-Jargon Mobile Triage',
        tag: 'VOICE + PAUSE',
      },
      {
        quote:
          '“Hinglish ya Hindi mein bolkar wapas saaf awaaz mein salah sunna parents aur buzurgon ke liye ise sach mein aasan banata hai.”',
        name: 'Bilingual Accessibility',
        role: 'English · Hinglish · हिंदी',
        tag: 'READ-ALOUD',
      },
      {
        quote:
          '“Screen par shant saral bhasha aur ek tap ke andar real SHA-256 proof rakhna empathy aur engineering dono ko saath laata hai.”',
        name: 'Reviewer & Jury View',
        role: 'Verifiable Proof Layer',
        tag: 'SHA-256 PROOF',
      },
    ],

    footerHeading: 'Shant madad jab waqt lage',
    footerSub: 'bahut tez.',
    footerNote: 'Calm Shield Template · Multilingual Multimodal AI Triage',
  },
  hi: {
    navLiveCheck: 'लाइव जांच',
    navHowItWorks: 'कैसे काम करता है',
    navPrivacy: 'गोपनीयता',
    navGuide: 'सहायता',
    menuOpen: 'मेनू खोलें',
    menuClose: 'मेनू बंद करें',

    islandReady: 'जांच के लिए तैयार · लॉगिन नहीं',
    islandListening: 'आवाज़ सुन रहे हैं',
    islandChecking: 'ध्यान से जांच हो रही है...',
    islandPause: 'शांत विराम सक्रिय',
    islandSafe: 'सुरक्षित लगता है',
    islandCaution: 'ध्यान से जांचें',
    islandHigh: 'रुकें · ध्यान ज़रूरी',
    islandExpandedHint: 'आपकी सामग्री केवल इस ब्राउज़र सत्र में रहती है जब तक आप स्वयं कॉपी न करें।',

    heroLine1: 'रुकें और स्पष्ट जांचें',
    heroLine2Italic: 'कोई कदम उठाने से पहले।',
    heroSubtitle:
      'Calm Shield आवाज़, संदेश, स्क्रीनशॉट और वीडियो को एक शांत जगह लाता है—ताकि तनाव के समय कोई भी सेकंडों में सही जांच कर सके।',
    heroPrimaryCta: 'लाइव जांच शुरू करें',
    heroSecondaryCta: '1-टैप नमूना देखें',

    bridgeEyebrow: 'तनावपूर्ण क्षणों के लिए निर्मित',
    bridgeA: 'स्पष्टता तब शुरू होती है जब आप रुकते हैं,',
    bridgeBItalic: 'हर संकेत एक साथ परखते हैं,',
    bridgeC: 'और शांत निर्णय लेते हैं।',

    podEyebrow: 'लाइव कार्यक्षेत्र',
    podHeadingA: 'स्पष्ट जांचें।',
    podHeadingBItalic: 'कदम से पहले',
    podHeadingCFaded: 'रुकें।',
    podTabLabel: 'लाइव जांच पॉड',

    pillar1Eyebrow: '01 · इनपुट',
    pillar1Title: 'सेकंडों में मल्टीमॉडल जांच',
    pillar1Desc: 'संदेश पेस्ट करें, कॉल स्पीकर पर रखें, या बिना किसी तकनीकी झंझट के स्क्रीनशॉट और वीडियो जोड़ें।',
    pillar1Link: 'इनपुट स्टूडियो खोलें',
    pillar2Eyebrow: '02 · संकेत',
    pillar2Title: 'सरल भाषा में स्पष्ट कारण',
    pillar2Desc: 'दबाव की भाषा, स्वर और दृश्य संकेतों को साथ जांचकर बिना कठिन शब्दों के कारण बताता है।',
    pillar2Link: 'नमूना जांचें',
    pillar3Eyebrow: '03 · नियंत्रण',
    pillar3Title: 'हर निर्णय आपके हाथ में',
    pillar3Desc: 'शांत विराम टाइमर और होल्ड-टू-कन्फर्म गेट जल्दबाज़ी की गलती से बचाते हैं और तकनीकी प्रमाण अलग रखते हैं।',
    pillar3Link: 'गोपनीयता नियंत्रण देखें',

    tabWrite: 'लिखें',
    tabVoice: 'लाइव आवाज़',
    tabMedia: 'फ़ाइलें',

    composerLabel: 'जो प्राप्त हुआ साझा करें',
    composerPlaceholder: 'संदेश पेस्ट करें, जो कहा गया वह लिखें, या नीचे नमूना चुनें...',
    presetsHeading: '1-टैप नमूना आज़माएं:',
    attachLabel: 'स्क्रीनशॉट, ऑडियो, वीडियो या टेक्स्ट जोड़ें',
    uploadImage: 'फ़ोटो',
    uploadAudio: 'ऑडियो',
    uploadVideo: 'वीडियो',
    uploadText: 'टेक्स्ट फ़ाइल',
    dropzoneHint: 'स्क्रीनशॉट, ऑडियो, वीडियो या टेक्स्ट फ़ाइल यहाँ छोड़ें',
    voiceStudioTitle: 'बोलें या कॉल स्पीकर पर रखें',
    voiceStudioSub: 'सीधे ब्राउज़र में आवाज़ रिकॉर्ड करें—टाइपिंग की ज़रूरत नहीं।',
    recordStart: 'आवाज़ रिकॉर्ड करें',
    recordStop: 'रिकॉर्डिंग रोकें',
    recordingLive: 'लाइव सुन रहे हैं',
    micDenied: 'माइक की अनुमति बंद है। अनुमति दें या फ़ाइलें टैब का उपयोग करें।',
    videoExtracting: 'फ़्रेम पढ़े जा रहे...',
    clearBtn: 'साफ़ करें',
    analyzeBtn: 'अभी जांचें',
    analyzingBtn: 'जांच हो रही...',
    emptyInputError: 'जांचने से पहले संदेश लिखें, आवाज़ रिकॉर्ड करें, या फ़ाइल जोड़ें।',
    attachmentRemove: 'फ़ाइल हटाएं',
    videoFramesLabel: 'फ़्रेम',

    idleBadge: 'स्थिति',
    idleTag: 'तैयार',
    idleTitle: 'शांत चरण-दर-चरण समीक्षा',
    idleSubtitle: 'जांच चलाते ही आपका परिणाम, संकेत विवरण और विराम नियंत्रण यहाँ दिखाई देंगे।',
    idleFootnote: 'बाईं ओर नमूना टैप करें या अपना संदेश साझा करें।',

    checkingHeading: 'आपकी सामग्री की जांच हो रही है',
    checkingSub: 'हर संकेत को शांति और सावधानी से देखा जा रहा है...',
    step1Label: 'टेक्स्ट, आवाज़ या दृश्य सामग्री पढ़ी जा रही है',
    step2Label: 'दबाव और संगति की जांच की जा रही है',
    step3Label: 'आपके लिए स्पष्ट अगले कदम तैयार किए जा रहे हैं',

    severityBadge: {
      safe: 'सुरक्षित लगता है',
      caution: 'ध्यान से जांचें',
      high: 'रुकें · ध्यान ज़रूरी',
    },
    previewModeTag: 'टेम्पलेट प्रीव्यू',
    liveAiTag: 'लाइव जेमिनी एआई',
    scoreLabel: 'ध्यान',
    speakBtn: 'बोलकर सुनें',
    stopSpeakBtn: 'रोकें',
    ttsUnsupported: 'इस ब्राउज़र में बोलकर सुनाने की सुविधा उपलब्ध नहीं है।',
    pauseCardTitle: 'शांत विराम टाइमर',
    pauseBtn: 'रोकें',
    resumeBtn: 'चलाएं',
    resetBtn: 'रीसेट',
    reasonsTitle: 'मुख्य बातें',
    gateLabel: 'आपकी सहमति ज़रूरी',
    gateTitle: 'पुष्टि करें कि आपने आगे बढ़ने से पहले विराम लिया है',
    holdConfirmBtn: 'पुष्टि के लिए 1.2 सेकंड दबाए रखें',
    holdConfirmDone: 'विराम की पुष्टि हो गई',
    holdConfirmHint: 'थोड़ी देर दबाए रखें—ताकि घबराहट में गलत टैप न हो।',
    copySummaryBtn: 'सारांश कॉपी',
    copiedBtn: 'कॉपी हो गया',
    openDrawerBtn: 'मार्गदर्शित कदम',
    openFocusBtn: 'फ़ोकस स्क्रीन',
    inspectTechBtn: 'तकनीकी विवरण देखें',

    channelHeadingA: 'एक शांत कार्यक्षेत्र,',
    channelHeadingBItalic: 'हर माध्यम,',
    channelHeadingCFaded: 'स्पष्ट उत्तर',

    skyEyebrow: 'यह कैसे बचाता है',
    guideTitle: 'जल्दबाज़ी के समय सामान्य प्रश्न',
    guideSubtitle: 'कठिन शब्दों के बिना सरल उत्तर।',

    trustHeadingA: 'डिफ़ॉल्ट रूप से निजी,',
    trustHeadingBItalic: 'हर स्तर पर',
    trustSub: 'स्पष्ट नियंत्रण दिखाते हैं कि यह सत्र क्या जांचता है और आपके उपकरण पर क्या हमेशा बंद रहता है।',
    trustLink: 'लाइव जांच पर जाएं',
    trustCol1Title: 'केवल इस सत्र की जांच',
    trustCol1Bullets: [
      'कोई लॉगिन या खाता नहीं',
      'रीसेट पर डेटा साफ़',
      'मोबाइल और डेस्कटॉप पर तेज़',
    ],
    trustCol2Title: 'बैकग्राउंड एक्सेस पूरी तरह बंद',
    trustCol2Bullets: [
      'संपर्क सूची कभी नहीं पढ़ी जाती',
      'निजी फ़ोटो सुरक्षित रहते हैं',
      'केवल आपके चुने अपलोड की जांच',
    ],
    trustCol3Title: 'सत्यापित पारदर्शिता',
    trustCol3Bullets: [
      'वास्तविक SHA-256 पेलोड हैश',
      'मानव-नियंत्रित विराम गेट',
      'हिंदी व अंग्रेज़ी में बोलकर सहायता',
    ],
    privacyLockedHint: 'बंद है',

    drawerTitle: 'मार्गदर्शित अगले कदम',
    drawerSubtitle: 'एक समय में एक शांत कदम उठाएं।',
    drawerStepOf: 'चरण',
    drawerPrev: 'पीछे',
    drawerNext: 'अगला कदम',
    drawerDone: 'पूर्ण करें',
    drawerCompletedBanner: 'सभी चरण देख लिए गए। शांत रहकर स्वतंत्र रूप से पुष्टि करें।',

    focusExitBtn: 'फ़ोकस दृश्य बंद करें',
    focusHeading: 'गहरी सांस लें। जल्दबाज़ी न करें।',

    techTitle: 'तकनीकी और सत्यापन विवरण',
    techSubtitle: 'आम उपयोगकर्ताओं को शांत रखने के लिए मुख्य स्क्रीन से अलग रखा गया है।',
    techModel: 'मॉडल इंजन',
    techLatency: 'प्रतिक्रिया समय',
    techInputMode: 'इनपुट माध्यम',
    techHash: 'पेलोड SHA-256',
    techReasoning: 'संरचित तर्क',
    closeBtn: 'बंद करें',

    ctaTopA: 'सबसे सुरक्षित कदम तेज़',
    ctaTopBItalic: 'प्रतिक्रिया नहीं।',
    ctaBigA: 'पहले रुककर',
    ctaBigBItalic: 'जांचना है।',
    ctaBtn: 'लाइव जांच शुरू करें',

    stickyItems: [
      {
        navLabel: 'तनाव के क्षणों के लिए निर्मित',
        eyebrow: '01 · पहले शांति',
        titleA: 'उन लोगों के लिए जो',
        titleBItalic: 'जल्दबाज़ी के दबाव में हैं',
        desc: 'कोई जटिल डैशबोर्ड या लॉगिन स्क्रीन नहीं। बड़े बटन, सरल भाषा और बोलकर सुनाने की सुविधा हर किसी को स्पष्ट दिशा देती है।',
        badge: 'बिना लॉगिन',
      },
      {
        navLabel: 'हर संकेत सरल शब्दों में',
        eyebrow: '02 · स्पष्ट कारण',
        titleA: 'टेक्स्ट, आवाज़ और दृश्य',
        titleBItalic: 'सब कुछ एक साथ परखें',
        desc: 'मल्टीमॉडल एआई हर संकेत को मिलाकर सरल भाषा में कारण समझाता है और सामान्य संदेशों को सुरक्षित रखता है।',
        badge: 'मल्टीमॉडल जांच',
      },
      {
        navLabel: 'नियंत्रण हमेशा आपके हाथ में',
        eyebrow: '03 · विराम सुरक्षा',
        titleA: 'जल्दबाज़ी से बचाए बिना',
        titleBItalic: 'कठिन प्रक्रिया के',
        desc: 'शांत विराम टाइमर, होल्ड-टू-कन्फर्म गेट और मार्गदर्शित कदम घबराहट में गलत निर्णय लेने से रोकते हैं।',
        badge: '1.2s सुरक्षा लॉक',
      },
    ],

    galaxyEyebrow: 'क्षमताएं',
    galaxyTitleA: 'हर माध्यम को जोड़ें',
    galaxyTitleBItalic: 'एक शांत सुरक्षा में।',
    galaxyBtn: 'लाइव जांच खोलें',

    storiesEyebrow: 'वास्तविक उपयोग',
    storiesHeadingA: 'उन क्षणों के लिए जब',
    storiesHeadingBItalic: 'स्पष्टता सबसे ज़रूरी हो',
    storyPrevLabel: 'पिछला उदाहरण',
    storyNextLabel: 'अगला उदाहरण',
    stories: [
      {
        quote:
          '“जब कोई लाइव कॉल पर घबराया हो, तो वह जटिल ग्राफ़ नहीं समझ सकता। एक बड़ा वॉइस बटन और 90 सेकंड का शांत विराम पूरा फ़र्क डाल देता है।”',
        name: 'सरल उपयोगकर्ता प्रवाह',
        role: 'बिना जटिल शब्दों के सहायता',
        tag: 'आवाज़ + विराम',
      },
      {
        quote:
          '“हिंदी या हिंग्लिश में बात करके तुरंत स्पष्ट आवाज़ में सही सलाह सुनना माता-पिता और बुज़ुर्गों के लिए इसे सच में उपयोगी बनाता है।”',
        name: 'बहुभाषी पहुंच',
        role: 'English · Hinglish · हिंदी',
        tag: 'बोलकर सहायता',
      },
      {
        quote:
          '“मुख्य स्क्रीन को शांत रखते हुए एक टैप के भीतर वास्तविक SHA-256 सत्यापन और मॉडल तर्क देना सहानुभूति व तकनीक दोनों दिखाता है।”',
        name: 'समीक्षक दृश्य',
        role: 'सत्यापित प्रमाण परत',
        tag: 'SHA-256 प्रमाण',
      },
    ],

    footerHeading: 'स्पष्ट और शांत सहारा जब समय लगे',
    footerSub: 'तनावपूर्ण।',
    footerNote: 'Calm Shield टेम्पलेट · बहुभाषी मल्टीमॉडल एआई कार्यक्षेत्र',
  },
};
