/** A conservative voice activity gate for the recorder's dBFS meter. */
export function advanceVoiceMeter(input: { level: number; now: number; startedAt: number; heardSpeech: boolean; lastSpeechAt: number }) {
  const speech = input.level > -48;
  const heardSpeech = input.heardSpeech || speech;
  const lastSpeechAt = speech ? input.now : input.lastSpeechAt;
  return {
    heardSpeech,
    lastSpeechAt,
    shouldStop: heardSpeech && input.now - lastSpeechAt >= 1_350 && input.now - input.startedAt >= 650,
  };
}

/** A chat failure after transcription must not offer an audio retry that charges speech recognition again. */
export function transcriptAlreadyReady(failure: unknown) {
  return typeof failure === 'object' && failure !== null && 'transcriptReady' in failure && failure.transcriptReady === true;
}
