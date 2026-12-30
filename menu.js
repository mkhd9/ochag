// Меню, состав, порции и цены в рублях редактируются здесь.
// Пищевая ценность ориентировочная, за указанную порцию. БЖУ в граммах.
function nutrition(kcal, protein, fat, carbs) {
  return { kcal, protein, fat, carbs };
}

function addNutrition(total, serving, quantity = 1) {
  for (const key of Object.keys(total)) total[key] += serving[key] * quantity;
  return total;
}

const MENU = {
  shawarma: [
    {
      id: "classic",
      name: "Шаурма классическая",
      price: 220,
      description: "Состав: курица, капуста, помидоры, огурцы, морковь по-корейски, фирменный чесночный соус, лаваш.",
      size: "350–400 г",
      nutrition: nutrition(590, 30, 26, 59),
    },
    {
      id: "cheese",
      name: "Шаурма сырная",
      price: 260,
      description: "Состав: курица, сыр моцарелла, капуста, помидоры, огурцы, сырный соус, чесночный соус, лаваш.",
      size: "400 г",
      nutrition: nutrition(700, 37, 34, 62),
    },
    {
      id: "spicy",
      name: "Шаурма острая",
      price: 250,
      description: "Состав: курица, острый соус, корейская морковь, капуста, огурцы, помидоры, маринованный перец, лаваш.",
      size: "380–400 г",
      nutrition: nutrition(570, 33, 22, 60),
    },
    {
      id: "beef",
      name: "Шаурма с говядиной",
      price: 320,
      description: "Состав: говядина, свежие овощи, маринованные огурцы, красный лук, фирменный соус, лаваш.",
      size: "400 г",
      nutrition: nutrition(680, 34, 32, 64),
    },
    {
      id: "double",
      name: "Шаурма двойная",
      price: 320,
      description: "Состав: двойная порция курицы, капуста, помидоры, огурцы, картофель фри, два фирменных соуса, лаваш.",
      size: "500–550 г",
      nutrition: nutrition(930, 55, 42, 83),
    },
    {
      id: "plate",
      name: "Шаурма на тарелке",
      price: 350,
      description: "Состав: курица, картофель фри, свежие овощи, солёные огурцы, чесночный соус, зелень, лаваш.",
      size: "450–500 г",
      nutrition: nutrition(810, 42, 34, 84),
    },
  ],
  snacks: [
    {
      id: "nuggets-fries",
      name: "Наггетсы с картофелем фри",
      price: 250,
      description: "Состав: куриные наггетсы, картофель фри, кетчуп, сырный соус.",
      size: "250–300 г",
      nutrition: nutrition(700, 23, 36, 71),
    },
    {
      id: "fries",
      name: "Картофель фри",
      price: 130,
      description: "Состав: картофель, соль, специи, соус на выбор.",
      size: "150 г",
      nutrition: nutrition(460, 5, 23, 58),
    },
    {
      id: "strips",
      name: "Куриные стрипсы",
      price: 270,
      description: "Состав: куриное филе в хрустящей панировке, специи, соус на выбор.",
      size: "250 г",
      nutrition: nutrition(575, 42, 31, 32),
    },
    {
      id: "hot-dog",
      name: "Хот-дог фирменный",
      price: 180,
      description: "Состав: сосиска, булочка, корейская морковь, маринованный огурец, кетчуп, горчица, майонез.",
      size: "200 г",
      nutrition: nutrition(455, 13, 27, 40),
    },
    {
      id: "quesadilla",
      name: "Кесадилья с курицей",
      price: 280,
      description: "Состав: лаваш, курица, сыр, помидоры, болгарский перец, фирменный соус.",
      size: "300 г",
      nutrition: nutrition(635, 32, 31, 57),
    },
    {
      id: "salad",
      name: "Овощной салат",
      price: 150,
      description: "Состав: помидоры, огурцы, капуста, болгарский перец, зелень, растительное масло.",
      size: "200 г",
      nutrition: nutrition(140, 3, 10, 10),
    },
  ],
  drinks: [
    { id: "cola", name: "Coca-Cola / аналоги", price: 100, size: "0,5 л", nutrition: nutrition(210, 0, 0, 53) },
    { id: "tea", name: "Холодный чай", price: 100, size: "0,5 л", nutrition: nutrition(125, 0, 0, 31) },
    { id: "water", name: "Вода", price: 60, size: "0,5 л", nutrition: nutrition(0, 0, 0, 0) },
    { id: "ayran", name: "Айран", price: 100, size: "0,5 л", nutrition: nutrition(160, 10, 8, 12) },
    { id: "compote", name: "Домашний компот", price: 100, size: "0,5 л", nutrition: nutrition(160, 0, 0, 40) },
  ],
  combo: [
    { id: "combo-1", name: "Комбо №1", price: 290, description: "Состав: классическая шаурма + напиток.", nutritionFrom: ["classic", "cola"] },
    { id: "combo-2", name: "Комбо №2", price: 350, description: "Состав: сырная шаурма + картофель фри.", nutritionFrom: ["cheese", "fries"] },
    { id: "combo-3", name: "Комбо №3", price: 390, description: "Состав: двойная шаурма + напиток.", nutritionFrom: ["double", "cola"] },
    { id: "combo-4", name: "Комбо №4", price: 350, description: "Состав: наггетсы + картофель фри + напиток.", nutritionFrom: ["nuggets-fries", "cola"] },
  ],
};

const basePortions = new Map(
  [...MENU.shawarma, ...MENU.snacks, ...MENU.drinks].map((item) => [item.id, item.nutrition]),
);

// Для комбо с напитком в расчёте используется обычная кола, 0,5 л.
for (const combo of MENU.combo) {
  combo.nutrition = combo.nutritionFrom.reduce(
    (total, id) => addNutrition(total, basePortions.get(id)),
    nutrition(0, 0, 0, 0),
  );
  if (combo.nutritionFrom.includes("cola")) {
    combo.nutritionNote = "Для расчёта взята кола, 0,5 л.";
  }
}

const SHAWARMA_ADDONS = [
  { id: "extra-cheese", name: "Сыр", price: 20, nutrition: nutrition(70, 5, 5, 1) },
  { id: "hot-sauce", name: "Острый соус", price: 20, nutrition: nutrition(15, 0, 0, 4) },
  {
    id: "extra-meat", name: "Двойное мясо", price: 60,
    nutrition: nutrition(165, 31, 4, 0),
    nutritionByItem: { beef: nutrition(220, 26, 13, 0) },
  },
  {
    id: "no-onion", name: "Без лука", price: 0,
    nutrition: nutrition(0, 0, 0, 0),
    nutritionByItem: { beef: nutrition(-6, 0, 0, -1) },
  },
];
