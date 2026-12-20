// One optional direction on the private page, tied to a declaration or a
// committed outcome. No plot counter, new information, dice or state writes.
import type { TurnInput } from "../contracts.ts";
import type { RuntimeSource } from "../server-contracts.ts";
import { irreversibleInput } from "./depth.ts";
import { parseDmOptions } from "./options.ts";
import { localTraces } from "./plans.ts";
import { directSpeaker } from "./speaker-view.ts";

const quiet = /(?<!\p{L})(?<!не |не буду |не хочу |don't |do not |won't |not |never )(?:молчу|помолчим|молча сижу|в тишине|посидеть рядом|перевожу дух|даю (?:ей|ему|им) время|слушаю (?:город|море|дождь|тишину)|sit (?:quietly|in silence)|say nothing|stay silent|let the silence|catch my breath|give (?:her|him|them) (?:a moment|time))(?!\p{L})/u;
const depart = /(?<!\p{L})(?<!не |не буду |не хочу |don't |do not |won't |not |never )(?:прощаюсь|на этом все|заканчиваю разговор|меня это устраивает|отказываюсь от (?:дела|задания|предложения)|say goodbye|end the conversation|that is all|that's all|decline the job|turn down the offer)(?!\p{L})/u;
const meet = /(?<!\p{L})(?:позавтрак\p{L}*|завтрак\p{L}*|встретимся|договорились|назначаю встречу|жду до|пропускаю время|проматываю|breakfast|see you (?:at|tomorrow)|let's meet|meet (?:you|me) at|wait until|skip ahead|fast forward)(?!\p{L})/u;
const dispute = /(?<!\p{L})(?:возраз\p{L}*|против (?:этого|меня)|чью сторону|на чьей стороне|выбор между|посредник\p{L}*|уступк\p{L}*|условия|кто заплатит|обе стороны|примир\p{L}*|рассудить|who pays|argue against|both sides|whose side|mediate|broker|negotiate|their terms|choose between|compromise|challenge my)(?!\p{L})/u;
const trust = /(?<!\p{L})(?:преда(?:ть|ст|л[аи]?|тель\p{L}*)|довер\p{L}*|подкуп\p{L}*|верност\p{L}*|измен[ауе]|выдать (?:его|ее|их)|betray\p{L}*|bribe|loyalt\p{L}*|trust|sell \w+ out|double.cross)(?!\p{L})/u;
const back = /(?<!\p{L})(?:что изменилось|возвращаюсь|снова здесь|что стало|чем кончилось|кому помогло|последствия|что теперь|как теперь|remember when|what changed|return to|back here|what became|what happened to|consequences|how did it end)(?!\p{L})/u;
const action = /(?<!\p{L})(?:атакую|стреляю|наношу удар|в бой|бегу|врываюсь|attack|charge|shoot|sprint)(?!\p{L})/u;
const talk = /(?<!\p{L})(?:говорю|прошу|спрашиваю|отвечаю|ask|say|tell|answer)(?!\p{L})/u;
const normalize = (text: string) => text.normalize("NFC").toLowerCase().replaceAll("ё", "е").replaceAll("’", "'").replace(/\s+/gu, " ").trim();

const notes = {
  quiet: [
    "Let the player set the silence. One sound or a small response can carry it. Leave the space open, without a hook or a demand for an answer.",
    "Оставь игроку тишину. Может хватить звука или ответного жеста. Дай побыть здесь без новой завязки и без требования ответить.",
  ],
  exit: [
    "Honor the ending after the declared actions. Let the last reply or a changed detail stand. A goodbye alone does not move the party. Leave declined work behind.",
    "Доведи заявленные действия до конца. Заверши на ответе или перемене в обстановке. Прощание само по себе не означает переход. Не возвращай отвергнутое дело.",
  ],
  meeting: [
    "Only for a confirmed meeting with a known time and place, record quest kind=promise with counterpartRef, one locationRefs entry, dueInMinutes and appointmentLeadMinutes for departure. An invitation alone is tentative. Respect a pause before narrating a skip.",
    "Для подтверждённой встречи с известными местом и временем запиши quest kind=promise, counterpartRef, одно место в locationRefs, dueInMinutes и appointmentLeadMinutes на дорогу. Приглашение ещё не согласие. До рассказа о пропуске времени проверь паузу.",
  ],
  dispute: [
    "Let each actual side defend something specific. Who bears the cost of agreement? A good counteroffer can change a mind. Respect evidence, unequal power and a third way.",
    "Что конкретно защищает каждая из сторон и кто заплатит за соглашение? Покажи это в их доводах. Учитывай факты и неравенство сил. Удачная уступка или третий путь могут сработать.",
  ],
  loyalty: [
    "Weigh a real competing duty against established loyalty. Betrayal needs motive, opportunity and a tell someone could have noticed. Without them, let trust hold. Allow intervention before an irreversible loss.",
    "Сопоставь прежнюю верность с реальным встречным долгом. Для предательства нужны мотив, возможность и примета, которую можно было заметить. Иначе сохрани доверие. Дай вмешаться до невосполнимой потери.",
  ],
  consequence: [
    "Use a recorded choice only where it could have mattered. Show its effect in what is now possible, what someone offers or what is missing. Respect witnesses and later corrections. The cause can stay unstated.",
    "Где прежний выбор мог что-то изменить, покажи след в доступном теперь действии, цене, жесте или исчезновении привычной вещи. Учитывай свидетелей и поздние поправки. Причину можно не называть.",
  ],
  after: [
    "Let the outcome land before the next demand. Give the player a chance to notice the cost, celebrate or talk. An existing urgent danger still matters.",
    "Дай почувствовать итог, заметить цену, отпраздновать или заговорить. Не торопись со следующим поручением. Уже возникшую опасность учитывай.",
  ],
  risk: [
    "Where a real loss is possible, make its warning legible while there is still time to act. Let the player's shortcut work. Do not choose their price for them.",
    "Если есть реальный риск потери, покажи примету, пока ещё можно вмешаться. Дай сработать короткому пути. Принимать ли цену, решает игрок.",
  ],
  close: [
    "Answer the outstanding question if possible. When answered or truly blocked, end on the result or give the missing condition. Preserve a new question the player actually asks. No automatic closing prompt.",
    "Если ответ доступен, дай его. Если дело упёрлось в препятствие, назови недостающее условие. Новый вопрос игрока важен сам по себе. На результате можно закончить без дежурного вопроса.",
  ],
} as const;

export function sceneDirection(source: RuntimeSource, input: TurnInput, ru: boolean) {
  const { snapshot, runtime } = source;
  if (input.mode !== "game" || input.mechanic || input.companionId || input.campaignId !== snapshot.campaign.id ||
      source.astraResponseMode === "public-unified" || parseDmOptions(source.dmOptions).pureSimulation ||
      runtime.encounters.some(e => e.status !== "ended") || /^\s*🎲/u.test(input.input)) return "";
  const line = normalize(input.input);
  if (!line || action.test(line)) return "";
  const history = runtime.turns.filter(t => t.mode === "game" && t.status === "committed" &&
    t.id !== input.operationId && t.campaign_id === input.campaignId).slice(-2);
  const last = history.at(-1);
  if (last?.askedCheck) return "";
  const hint = (key: keyof typeof notes) => notes[key][ru ? 1 : 0];
  if (depart.test(line)) return hint("exit");
  if (meet.test(line)) return hint("meeting");
  if (quiet.test(line)) return hint("quiet");
  if (dispute.test(line)) return hint("dispute");
  if (trust.test(line)) return hint("loyalty");
  if (irreversibleInput(line)) return hint("risk");
  if (back.test(line)) {
    const place = snapshot.publicState.current_location_id;
    const focus = directSpeaker(source, input);
    const linked = snapshot.quests.some(q => q.campaign_id === input.campaignId && q.status !== "archived" &&
      (focus ? q.detail?.counterpartId === focus : place && q.detail?.locationIds?.includes(place)));
    if (linked || (!focus && localTraces(source.privateState, place, runtime.worldMinutes).length)) return hint("consequence");
  }
  if (!last || last.choice) return "";
  if (last.nextTension === "climax") return hint("risk");
  if (last.nextTension !== "tense" && (last.playerMoment || last.sceneKinds?.includes("combat") ||
      (last.nextTension === "calm" && history[0]?.nextTension === "tense"))) return hint("after");
  if (last.sceneKinds?.includes("conversation") && talk.test(line) &&
      (normalize(last.input) === line || (history.length > 1 && history.every(t => t.narration?.trim().endsWith("?")))))
    return hint("close");
  return "";
}
