// A new, disposable solo table. Only the starting situation is authored.
// The private situation travels through the same prep records as a campaign.
import { loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { parsePrep, prepWrites, drawPrepSeeds, seedPrepWrites } from "../../src/lib/gameplay/dm-loop/hidden-layer.ts";
import { secondShift } from "../../src/lib/adventures/second-shift.ts";

const place = "Ворота шахты";
export const opening = "Дождь барабанит по навесу у шахты. На доске горят шесть медных ламп. Под ними латунная табличка с именами пропавшей смены. Десятник Орин заводит насос. «Шестеро внизу. За каждого, кого выведешь, заплачу». О табличку постукивает тонкая проволока.";
const example = {
  world: { title: secondShift.ru.title, premise: "Шахтёрский посёлок в низине. Ручные насосы, редкая старая магия. Посторонние ещё не знают Ладу." },
  name: "Лада", description: "Я землемер. Знаю старые выработки. Ношу полевой блокнот с мелком.",
  caps: ["Знаю старые выработки"], limits: [], item: "полевой блокнот с мелком",
  location: place, adventure: secondShift.ru.premise, npc: "Орин",
  situation: "У доски с лампами десятник Орин пытается завести насос, пока прибывает вода.", narration: opening,
};
export async function gateCampaign() {
  const c = await loopCampaign({ example, language: "ru", instructions: "ru", startMinutes: 1000 });
  try {
    const source = (await c.f.one("select public.rpg_dossier($1,$2,'source','{}'::jsonb,null) r", [c.owner, c.cid])).r;
    const prep = parsePrep(JSON.stringify({
      truth: "Сорок лет назад в нижнем убежище заклинание замедлило время. Там живы 23 человека с памятной доски. Один из них, Даро Вейл, думает, что его сын Орин ещё маленький. Орин — нынешний десятник. Эту связь никто не сообщил Орину. Это другая смена, помимо шестерых нынешних. У Орина три банки топлива для насоса. Быстрое спасение экономит топливо. За каждого из шести он обещает восемь монет. Не требуй второй работы. Факты о мире не предписывают поступки игрока.",
      clues: ["В переговорной трубе у старого водозабора слышен голос Даро.", "На плане вентиляции указан путь к нижней решётке.", "Тонкая сигнальная проволока за табличкой уходит к старому водозабору. Снизу могут ответить на вызов."],
      wonder: { thing: "Медные лампы", history: "Сделаны после обвала", question: "На кого указывает дужка?" },
      region: "Низина", places: [{ name: place, job: "Спасение шахтёров" }],
      length: { turns: 25, hours: 2 }, errand: "Вывести людей из шахты", reward: "Восемь монет за каждого спасённого из шести.",
      fronts: [{ key: "water", threat: "Вода прибывает", impendingDoom: "Старый водозабор затоплен", segments: 6, minutesPerSegment: 5,
        grimPortents: ["Скрылась первая ступенька.", "Вода доходит до решётки."] }],
    }), "ru");
    if (!prep) throw Error("Cannot prepare the mine.");
    const seeds = drawPrepSeeds(prep, source, () => 980);
    const filled = seedPrepWrites(source, seeds.rows, JSON.stringify({
      routes: [{clue:1, via:"witness", source:"Даро в переговорной трубе"}, {clue:2, via:"record", source:"План вентиляции"}, {clue:3, via:"event", source:"Стук сигнальной проволоки"}],
      seeds: seeds.drawn.filter(r => r.place === place).map(r => ({place:r.place, what:"Дужка каждой лампы указывает на своего шахтёра. Лампа гаснет, когда человек спасён. Проволока стучит даже без насоса."})),
    }), seeds.adventure);
    if (!filled.ready) throw Error("Mine prep incomplete.");
    await c.dossier("private_notes", { set: [...prepWrites(prep, source), ...filled.writes], remove: [] }, await c.f.fence(c.cid));
    return c;
  } catch (error) { await c.f.db.close(); throw error; }
}
