import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { handleAnalyzeRequest } from '../api/analyze.ts';
import { resetCircuitBreakers } from '../src/engine/providers/circuitBreaker.ts';
import { GeminiProvider } from '../src/engine/providers/geminiProvider.ts';
import type { LanguageCode, PackId, Verdict } from '../src/engine/types.ts';

dotenv.config();

interface DrillCase {
  id: string;
  tags: string[];
  language: LanguageCode;
  packId?: PackId;
  input: { text: string; repeatCount?: number; transcript?: string; attachments?: Array<Record<string, unknown>> };
  expectedHttpStatus?: number;
  expectedVerdicts: Verdict[];
  mustHaveTactics: string[];
  mustNotHave: string[];
}

interface DrillSpec {
  drillName: string;
  packId: PackId;
  psContext: string;
  tagFilter?: string;
}

const DRILLS: DrillSpec[] = [
  {
    drillName: '1. AI Voice-Clone Family Emergency Call',
    packId: 'voiceCloneCall',
    psContext:
      'Problem Statement: Detect AI voice-cloned emergency phone calls impersonating family members demanding immediate money and secrecy. Provide 2 private-knowledge questions and calm guidance.',
    tagFilter: 'voice',
  },
  {
    drillName: '2. AI Face/Video Impersonation (Digital Arrest / Executive)',
    packId: 'videoImpersonation',
    psContext:
      'Problem Statement: Protect citizens on live video calls against fake CBI/police digital arrest officers and deepfake executives. Explain deepfake limits honestly.',
    tagFilter: 'video',
  },
  {
    drillName: '3. Elderly Panic-Call Co-Pilot',
    packId: 'elderCopilot',
    psContext:
      'Problem Statement: Build an ultra-calm Grade-6 co-pilot for elderly non-tech-savvy users under live phone pressure in EN/Hinglish/Hindi.',
    tagFilter: 'elder',
  },
  {
    drillName: '4. Post-Scam Containment & 1930 Action Router',
    packId: 'postScamContainment',
    psContext:
      'Problem Statement: Victim already sent money or shared OTP/APK. Output time-ordered bank freeze, 1930, cybercrime.gov.in, and family summary immediately.',
    tagFilter: 'contain',
  },
  {
    drillName: '5. Hybrid Link / KYC / UPI QR Scam Shield',
    packId: 'generalFraudShield',
    psContext:
      'Problem Statement: Detect fake FASTag, electricity, KYC, APK, and QR-to-receive links in Hinglish/Hindi/English with zero false alarms on real bank alerts.',
    tagFilter: 'link',
  },
  {
    drillName: '6. SURPRISE PS: Cybercrime Complaint Drafter & WhatsApp Group Monitor',
    packId: 'generalFraudShield',
    psContext:
      'Surprise Problem Statement: Draft a structured 1930 / cybercrime.gov.in incident summary (what, when, amount, UTR/UPI, caller, evidence list) from WhatsApp group investment scam chats or voice notes using reportDraft.',
    tagFilter: 'subtle',
  },
];

async function runDrills() {
  const allCases = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'tests/cases/cases.json'), 'utf8'),
  ) as DrillCase[];
  const useLive = process.env.DRILL_LIVE === '1' && new GeminiProvider().hasValidKey();

  const summaryRows = [];
  for (const drill of DRILLS) {
    const startMs = Date.now();
    // Filter matching pack/tag cases plus sample of safe controls (10 safe controls + pack cases)
    const relevant = allCases.filter(
      (c) =>
        (c.packId === drill.packId || (drill.tagFilter && c.tags.includes(drill.tagFilter))) &&
        !c.tags.includes('safe-control'),
    );
    const safeSample = allCases.filter((c) => c.tags.includes('safe-control')).slice(0, 10);
    const suite = [...relevant, ...safeSample];

    let passed = 0;
    let draftAttachedCount = 0;

    for (const c of suite) {
      resetCircuitBreakers();
      const res = await handleAnalyzeRequest(
        {
          text: c.input.repeatCount ? Array(c.input.repeatCount).fill(c.input.text).join(' ') : c.input.text,
          language: c.language,
          packId: drill.packId,
          psContext: drill.psContext,
          transcript: c.input.transcript,
          attachments: c.input.attachments,
          forceRules: !useLive,
        },
        { skipSleep: true },
      );

      if (c.expectedHttpStatus === 400) {
        if (res.status === 400) passed += 1;
        continue;
      }
      if (res.status !== 200) continue;
      const final = res.payload.finalResult as Record<string, unknown> | undefined;
      if (!final) continue;
      const verdict = final.verdict as Verdict;
      if (c.expectedVerdicts.includes(verdict) && !c.mustNotHave.includes(verdict)) {
        passed += 1;
      }
      const extras = final.extras as Record<string, unknown> | undefined;
      if (extras && extras.reportDraft) {
        draftAttachedCount += 1;
      }
    }

    const elapsedMs = Date.now() - startMs;
    summaryRows.push({
      Drill: drill.drillName,
      Pack: drill.packId,
      Mode: useLive ? 'live-gemini' : 'rules-verify',
      Passed: `${passed}/${suite.length}`,
      ReportDrafts: `${draftAttachedCount}/${suite.length}`,
      ElapsedMs: elapsedMs,
    });
  }

  console.log('=== SCENARIO PACK DRILLS TIMED RESULTS (CONFIG-ONLY CHANGES) ===');
  console.table(summaryRows);
}

runDrills().catch((err) => {
  console.error('DRILLS_FATAL:', err);
  process.exit(1);
});
