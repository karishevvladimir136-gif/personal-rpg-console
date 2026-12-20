// Public offer only. The situation admits several routes and no predetermined ending.
export type EbbLanguage = "en" | "ru";
export const ebbKey = {
  ru: {
    title: "Ключ отлива",
    world: {
      title: "Ветроград",
      premise: "D&D 5e. Ветроград, вольный порт на семи мостах. Вдоль Верхнего канала горят фонари гильдий. Внизу на отмели семьи грузчиков поставили дома на сваях. Под старым монетным двором прилив до сих пор крутит громадное штемпельное колесо. Ночью сторожевые доспехи обходят цеха. Говорят, они всё ещё принимают жалованье.",
    },
    name: "Левен",
    description: "Я Левен, человек, воин 3-го уровня. Служил на мостах Ветрограда. В отставку вышел вместе со щитом, мечом и неоплаченным счётом за разбитые в трактире окна. Умею лазать по мокрым сваям и держать строй. Магией не владею.",
    premise: "У входа в подземелья монетного двора. После ночной кражи пропал Ключ отлива. Им можно повернуть затопленный шлюз. Гильдия предлагает 80 золотых за ключ до прихода зерновой баржи. Жители отмели боятся, что открытый шлюз смоет их дома. Слышен человек за решёткой. Сюда сходятся лестница караула, лаз под весами и канал для отвода воды. Я ещё ничего никому не обещал.",
    companions: "Фитиль, вор с отмычками, вырос на отмели. Эльма, маг, работала на гильдию, пока та платила за опыты. Бран, клерик, два дня ищет пропавшего ученика. Все трое третьего уровня. Каждый решает сам, чем готов рисковать.",
    wishes: "Хочу исследовать подземелье. За весовой пусть будут штемпельный зал, старый архив долгов и камера шлюза с обходом между ними. Пусть осторожность помогает заметить ловушки, со стражей можно договориться, а бой меняет обстановку. У обеих сторон есть люди, которым грозит беда. Прими и неожиданное решение. Дай спутникам спорить и действовать в пределах того, что они знают.",
    place: "Подземная весовая",
    narration: "Вечер. Из пасти каменной рыбы над решёткой сыплются мокрые медяки. Фитиль ловит один и трёт рукавом.\n\n— Завтрашнее число. Вот же ловкачи.\n\nБран опускается на колени. По ту сторону решётки кто-то водит ложкой по прутьям.\n\n— Пожалуйста, не открывайте, — просит мальчишеский голос. — Оно на звук идёт.\n\nИз караулки тянет горячим воском. Под чашей весов чернеет узкий лаз. У сапог Эльмы вода в канавке меняет направление.",
  },
  en: {
    title: "The Ebb Key",
    world: {
      title: "Windharbor",
      premise: "D&D 5e. Windharbor, a free port of seven bridges. Guild lanterns line the High Canal. Porters have built stilt houses on the flats below. The tide still turns a huge stamping wheel beneath the old mint. Suits of armor patrol the workshops at night. People say they still take wages.",
    },
    name: "Leven",
    description: "I am Leven, a third-level human fighter. I served on the bridges of Windharbor. I retired with my shield, sword and an unpaid bill for several broken tavern windows. I can climb wet pilings and hold a line. I cannot cast spells.",
    premise: "At the entrance to the mint vaults. Someone stole the Ebb Key in the night. It turns the submerged sluice. The guild offers 80 gold for its return before the grain barge arrives. The families on the flats fear the open gate will sweep away their homes. Someone is behind the grate. The guard stairs, a crawlway beneath the scales and a drainage channel meet here. I have promised nothing.",
    companions: "Wick, a thief with lockpicks, grew up on the flats. Elma, a wizard, worked for the guild while it paid for her experiments. Bran, a cleric, has spent two days looking for his missing apprentice. All are level three. Each decides what to risk.",
    wishes: "I want a dungeon to explore. Beyond the weighing room put the stamping hall, the debt archive and the sluice chamber with a way around. Let care reveal traps, give the guards reasons to bargain and let a fight change the terrain. People on both sides have something to lose. Accept an unexpected solution. Let companions disagree and act on what they know.",
    place: "Underground weighing room",
    narration: "Evening. Wet pennies spill from the mouth of a stone fish above the grate. Wick catches one and rubs it on his sleeve.\n\n“Tomorrow's date. Clever bastards.”\n\nBran kneels. On the other side of the grate someone runs a spoon along the bars.\n\n“Please don't open it,” a boy whispers. “It comes when it hears you.”\n\nThe smell of hot wax drifts down the guard stairs. A narrow crawlway gapes under the pan of the scales. At Elma's boots, the water in the drain changes direction.",
  },
} as const;

export function ebbWorld(world: { title: string; premise: string; packVersionIds: readonly string[] } | null, lang: EbbLanguage) {
  const target = ebbKey[lang].world;
  return !!world && !world.packVersionIds.length && world.title === target.title && world.premise === target.premise;
}
