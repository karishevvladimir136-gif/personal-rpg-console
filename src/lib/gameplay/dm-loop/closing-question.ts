// A literal hand-off line belongs after the last outcome. Leave dialogue,
// inline prose, headings and other questions alone. The original assistant
// transcript remains intact, so the same line survives a pause or retry.
const QUESTIONS = ["What do you do?", "Что ты делаешь?"] as const;

export function splitClosingQuestion(text: string) {
  const body = text.trimEnd();
  const at = body.lastIndexOf("\n") + 1;
  const question = QUESTIONS.find((choice) => body.slice(at).trimStart() === choice);
  return question ? { text: body.slice(0, at).trimEnd(), question } : { text, question: null };
}

/** Delay only a possible final line and its separator. When a prefix diverges
 * (e.g. "What do you do? she asks"), release it in the same stream event.
 * A failed request never flushes its speculative suffix. */
export function closingQuestionStream(send: (text: string) => void) {
  let pending = "", start = true;
  const emit = (piece: string) => {
    if (piece) { start = false; send(piece); }
  };
  return {
    push(piece: string) {
      const text = pending + piece;
      const body = text.trimEnd();
      const at = body.lastIndexOf("\n") + 1;
      const possible = (start || at > 0) && QUESTIONS.some((question) => question.startsWith(body.slice(at).trimStart()));
      const boundary = possible ? body.slice(0, at).trimEnd().length : body.length;
      pending = text.slice(boundary);
      emit(text.slice(0, boundary));
    },
    finish() {
      const { text } = splitClosingQuestion(pending);
      // joinText trims the end of a completed request before adding the
      // next separator. A newline before a private ledger is not public text.
      emit(text.trimEnd());
      pending = "";
    },
  };
}
