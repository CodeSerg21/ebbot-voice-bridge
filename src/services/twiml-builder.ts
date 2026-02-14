function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function voiceForLang(lang: string): string {
  return lang === 'sv-SE' ? 'Polly.Astrid' : 'Polly.Joanna';
}

export function buildPlayGatherResponse(audioUrl: string, gatherAction: string, language: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Play>${escapeXml(audioUrl)}</Play>
  <Gather input="speech" action="${escapeXml(gatherAction)}" speechTimeout="auto" language="${language}">
  </Gather>
</Response>`;
}

export function buildSayGatherResponse(text: string, gatherAction: string, language: string): string {
  const voice = voiceForLang(language);
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="${voice}" language="${language}">${escapeXml(text)}</Say>
  <Gather input="speech" action="${escapeXml(gatherAction)}" speechTimeout="auto" language="${language}">
  </Gather>
</Response>`;
}

export function buildTransferResponse(message: string, transferNumber: string, language: string): string {
  const voice = voiceForLang(language);
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="${voice}" language="${language}">${escapeXml(message)}</Say>
  <Dial>${escapeXml(transferNumber)}</Dial>
</Response>`;
}

export function buildGoodbyeResponse(message: string, language: string): string {
  const voice = voiceForLang(language);
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="${voice}" language="${language}">${escapeXml(message)}</Say>
  <Hangup/>
</Response>`;
}

export function buildFillerThenGather(fillerText: string, audioUrl: string, gatherAction: string, language: string): string {
  const voice = voiceForLang(language);
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="${voice}" language="${language}">${escapeXml(fillerText)}</Say>
  <Play>${escapeXml(audioUrl)}</Play>
  <Gather input="speech" action="${escapeXml(gatherAction)}" speechTimeout="auto" language="${language}">
  </Gather>
</Response>`;
}
