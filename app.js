const rubles = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});
const nutritionNumber = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
const nutritionLabels = [
  ["kcal", "Калории", "ккал"],
  ["protein", "Белки", "г"],
  ["fat", "Жиры", "г"],
  ["carbs", "Углеводы", "г"],
];

const storageKey = "ochag-cart";
// Telegram trims username-link drafts to its message limit (4096 by default).
const telegramDraftLimit = 4096;
const products = new Map();
for (const [category, items] of Object.entries(MENU)) {
  for (const item of items) products.set(item.id, { item, category });
}
const addons = new Map(SHAWARMA_ADDONS.map((addon) => [addon.id, addon]));
const orderItems = document.querySelector("#order-items");
const orderTitle = document.querySelector("#order-title");
const orderClear = document.querySelector("#order-clear");
const orderEmpty = document.querySelector("#order-empty");
const orderCount = document.querySelector("#order-count");
const orderTotal = document.querySelector("#order-total");
const barCount = document.querySelector("#cart-bar-count");
const barTotal = document.querySelector("#cart-bar-total");
const feedback = document.querySelector("#cart-feedback");
const checkout = document.querySelector("#checkout");
const customerName = document.querySelector("#customer-name");
const fulfillment = document.querySelector("#fulfillment");
const deliveryField = document.querySelector("#delivery-field");
const deliveryAddress = document.querySelector("#delivery-address");
const orderComment = document.querySelector("#order-comment");
const checkoutStatus = document.querySelector("#checkout-status");
const copyOrder = document.querySelector("#copy-order");
const manualCopy = document.querySelector("#manual-copy");
const copyText = document.querySelector("#order-copy-text");

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function nutritionPanel(caption, note) {
  const element = makeElement("div", "nutrition");
  const list = makeElement("dl", "nutrition-values");
  const fields = nutritionLabels.map(([key, label, unit]) => {
    const entry = makeElement("div");
    const value = makeElement("dd");
    entry.append(makeElement("dt", "", label), value);
    list.append(entry);
    return { key, unit, value };
  });
  element.append(makeElement("p", "nutrition-caption", caption), list);
  if (note) element.append(makeElement("p", "nutrition-caption", note));
  return {
    element,
    update(nutrients) {
      for (const { key, unit, value } of fields) {
        value.textContent = `${nutritionNumber.format(nutrients[key])} ${unit}`;
      }
    },
  };
}

const orderNutrition = nutritionPanel("За весь заказ, ориентировочно");
document.querySelector("#order-nutrition").append(orderNutrition.element);

function lineKey(itemId, addonIds) {
  return JSON.stringify([itemId, [...addonIds].sort()]);
}

function unitPrice(item, addonIds) {
  const base = Math.round(item.price * 100);
  return addonIds.reduce((sum, id) => sum + Math.round(addons.get(id).price * 100), base);
}

function portionNutrition(item, addonIds) {
  return addonIds.reduce((total, id) => {
    const addon = addons.get(id);
    return addNutrition(total, addon.nutritionByItem?.[item.id] ?? addon.nutrition);
  }, { ...item.nutrition });
}

function addonNames(addonIds) {
  return addonIds.map((id) => addons.get(id).name).join(", ");
}

function restoreCart() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw === null) return new Map();
    const lines = JSON.parse(raw);
    if (!Array.isArray(lines)) return new Map();

    const result = new Map();
    let total = 0;
    for (const line of lines) {
      const product = products.get(line?.itemId);
      if (!product || !Array.isArray(line.addonIds)
          || !Number.isSafeInteger(line.quantity) || line.quantity < 1) return new Map();

      const { item, category } = product;
      const { addonIds, quantity } = line;
      if ((category !== "shawarma" && addonIds.length)
          || !addonIds.every((id) => addons.has(id))
          || new Set(addonIds).size !== addonIds.length) return new Map();

      const key = lineKey(item.id, addonIds);
      total += unitPrice(item, addonIds) * quantity;
      if (result.has(key) || !Number.isSafeInteger(total)) return new Map();
      result.set(key, { item, addonIds, quantity });
    }
    return result;
  } catch {
    return new Map();
  }
}

const cart = restoreCart();
let cartTotal = 0;

function saveCart() {
  const lines = Array.from(cart.values(), ({ item, addonIds, quantity }) => ({
    itemId: item.id,
    addonIds,
    quantity,
  }));
  try {
    localStorage.setItem(storageKey, JSON.stringify(lines));
  } catch {
    // При недоступном хранилище корзина работает до закрытия или обновления страницы.
  }
}

function changeCart(item, addonIds, quantity, focus) {
  const key = lineKey(item.id, addonIds);
  const previous = cart.get(key)?.quantity ?? 0;
  const nextTotal = cartTotal + unitPrice(item, addonIds) * (quantity - previous);
  if (!Number.isSafeInteger(quantity) || !Number.isSafeInteger(nextTotal)) {
    feedback.textContent = "Не удалось увеличить количество.";
    return;
  }

  if (quantity > 0) {
    cart.set(key, { item, addonIds, quantity });
  } else {
    cart.delete(key);
  }
  saveCart();
  renderCart();
  feedback.textContent = `В корзине ${barCount.textContent} на сумму ${barTotal.textContent}.`;

  if (focus) {
    const row = orderItems.children[focus.index] ?? orderItems.lastElementChild;
    const control = row?.querySelector(`[data-action="${focus.action}"]`) ?? orderTitle;
    control.focus({ preventScroll: true });
  }
}

function renderOrderLine({ item, addonIds, quantity }, index) {
  const row = makeElement("li", "order-line");
  const options = addonNames(addonIds);
  const label = options ? `${item.name} (${options})` : item.name;
  const head = makeElement("div", "order-line-head");
  head.append(
    makeElement("strong", "", item.name),
    makeElement("strong", "", rubles.format(unitPrice(item, addonIds) * quantity / 100)),
  );
  row.append(head);
  if (options) row.append(makeElement("p", "order-options", options));

  const controls = makeElement("div", "order-controls");
  function control(action, text, description, nextQuantity) {
    const button = makeElement("button", action === "remove" ? "order-remove" : "", text);
    button.type = "button";
    button.dataset.action = action;
    button.setAttribute("aria-label", `${description}: ${label}`);
    button.addEventListener("click", () => {
      changeCart(item, addonIds, nextQuantity, { index, action });
    });
    return button;
  }
  controls.append(
    control("minus", "−", "Уменьшить количество", quantity - 1),
    makeElement("span", "", String(quantity)),
    control("plus", "+", "Увеличить количество", quantity + 1),
    control("remove", "Удалить", "Удалить из корзины", 0),
  );
  row.append(controls);
  return row;
}

function renderCart() {
  let count = 0;
  const nutrients = nutrition(0, 0, 0, 0);
  cartTotal = 0;
  const rows = Array.from(cart.values(), (line, index) => {
    count += line.quantity;
    cartTotal += unitPrice(line.item, line.addonIds) * line.quantity;
    addNutrition(nutrients, portionNutrition(line.item, line.addonIds), line.quantity);
    return renderOrderLine(line, index);
  });
  orderItems.replaceChildren(...rows);
  orderClear.disabled = !cart.size;
  orderEmpty.hidden = count > 0;
  orderCount.textContent = count ? `(${count} шт.)` : "";
  barCount.textContent = `${count} шт.`;
  orderTotal.textContent = barTotal.textContent = rubles.format(cartTotal / 100);
  orderNutrition.update(nutrients);
  clearCheckoutFeedback();
}

function renderMenuItem(item, category) {
  const row = makeElement("article", "menu-item");
  const photo = makeElement("img", "menu-photo");
  photo.src = `assets/menu/${item.id}.jpg`;
  photo.alt = "";
  photo.width = 480;
  photo.height = 360;
  photo.loading = "lazy";
  photo.decoding = "async";
  const body = makeElement("div", "menu-card-body");
  const price = makeElement("strong", "menu-price", rubles.format(item.price));
  body.append(makeElement("h4", "", item.name));
  if (item.size) body.append(makeElement("p", "menu-size", item.size));
  if (item.description) body.append(makeElement("p", "", item.description));
  const serving = nutritionPanel("На порцию, ориентировочно", item.nutritionNote);
  serving.update(item.nutrition);
  body.append(serving.element);

  const checkboxList = [];
  function selectedAddons() {
    return checkboxList.filter((input) => input.checked).map((input) => input.value);
  }
  if (category === "shawarma") {
    const options = makeElement("fieldset", "menu-options");
    options.append(makeElement("legend", "", "Добавки"));
    for (const addon of SHAWARMA_ADDONS) {
      const input = makeElement("input");
      input.type = "checkbox";
      input.value = addon.id;
      checkboxList.push(input);
      const label = makeElement("label", "menu-option");
      const details = makeElement("span", "", addon.name);
      const surcharge = `${addon.price ? "+" : ""}${rubles.format(addon.price)}`;
      details.append(makeElement("small", "", surcharge));
      label.append(input, details);
      options.append(label);
    }
    options.addEventListener("change", () => {
      const addonIds = selectedAddons();
      price.textContent = rubles.format(unitPrice(item, addonIds) / 100);
      serving.update(portionNutrition(item, addonIds));
    });
    body.append(options);
  }

  const add = makeElement("button", "menu-add", "Добавить");
  add.type = "button";
  add.setAttribute("aria-label", `Добавить в корзину: ${item.name}`);
  add.addEventListener("click", () => {
    const addonIds = selectedAddons();
    const quantity = cart.get(lineKey(item.id, addonIds))?.quantity ?? 0;
    changeCart(item, addonIds, quantity + 1);
    for (const input of checkboxList) input.checked = false;
    price.textContent = rubles.format(item.price);
    serving.update(item.nutrition);
  });
  const footer = makeElement("div", "menu-card-footer");
  footer.append(price, add);
  body.append(footer);
  row.append(photo, body);
  return row;
}

function addRailControls(category, rail) {
  const title = category.querySelector("h3");
  const heading = makeElement("div", "category-heading");
  title.replaceWith(heading);
  const controls = makeElement("div", "rail-controls");
  const previous = makeElement("button");
  const next = makeElement("button");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

  for (const [button, direction, label] of [[previous, -1, "Назад"], [next, 1, "Вперёд"]]) {
    button.type = "button";
    button.setAttribute("aria-label", `${label}, раздел «${title.textContent}»`);
    button.setAttribute("aria-controls", rail.id);
    const arrow = makeElement("span", "arrow");
    arrow.setAttribute("aria-hidden", "true");
    button.append(arrow);
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-disabled") === "true") return;
      const [first, second] = rail.children;
      const step = second.offsetLeft - first.offsetLeft;
      rail.scrollBy({ left: direction * step, behavior: reduceMotion.matches ? "instant" : "smooth" });
    });
    controls.append(button);
  }
  heading.append(title, controls);

  function updateRailControls() {
    const remaining = rail.scrollWidth - rail.clientWidth - rail.scrollLeft;
    previous.setAttribute("aria-disabled", String(rail.scrollLeft < 2));
    next.setAttribute("aria-disabled", String(remaining < 2));
    controls.hidden = rail.scrollWidth - rail.clientWidth < 2;
  }
  rail.addEventListener("scroll", updateRailControls, { passive: true });
  new ResizeObserver(updateRailControls).observe(rail);
  updateRailControls();
}

function trackMenuCategory() {
  const nav = document.querySelector(".category-nav");
  const links = [...nav.querySelectorAll("a")];
  const categories = links.map((link) => document.querySelector(link.hash));
  let activeLink;
  let pending = false;

  function update() {
    pending = false;
    const threshold = nav.getBoundingClientRect().bottom + 14;
    let index = 0;
    for (const [position, category] of categories.entries()) {
      if (category.getBoundingClientRect().top <= threshold) index = position;
    }
    if (activeLink === links[index]) return;
    activeLink?.removeAttribute("aria-current");
    activeLink = links[index];
    activeLink.setAttribute("aria-current", "location");
  }

  function scheduleUpdate() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(update);
  }
  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate);
  scheduleUpdate();
}

function clearCheckoutFeedback() {
  checkoutStatus.textContent = "";
  manualCopy.hidden = true;
  copyText.value = "";
}

function showCheckoutStatus(message) {
  checkoutStatus.textContent = message;
  checkoutStatus.scrollIntoView({ block: "nearest" });
}

function fieldError(field) {
  return document.getElementById(field.getAttribute("aria-describedby"));
}

function clearFieldError(field) {
  const error = fieldError(field);
  error.hidden = true;
  error.textContent = "";
  field.removeAttribute("aria-invalid");
}

function syncDeliveryField() {
  const isDelivery = fulfillment.value === "delivery";
  deliveryField.hidden = !isDelivery;
  deliveryAddress.disabled = !isDelivery;
  deliveryAddress.required = isDelivery;
  clearFieldError(deliveryAddress);
}

function checkoutError(message, field) {
  if (field) {
    const error = fieldError(field);
    error.textContent = message;
    error.hidden = false;
    field.setAttribute("aria-invalid", "true");
    field.focus({ preventScroll: true });
    field.scrollIntoView({ block: "center" });
  } else {
    showCheckoutStatus(message);
  }
  return null;
}

function buildOrderText() {
  clearCheckoutFeedback();
  if (!cart.size) return checkoutError("Корзина пуста. Добавьте хотя бы одну позицию из меню.");

  const name = customerName.value.trim();
  const isDelivery = fulfillment.value === "delivery";
  const address = deliveryAddress.value.trim();
  if (!name) return checkoutError("Укажите имя.", customerName);
  if (isDelivery && !address) return checkoutError("Укажите адрес доставки.", deliveryAddress);

  const lines = Array.from(cart.values(), ({ item, addonIds, quantity }, index) => {
    const sum = rubles.format(unitPrice(item, addonIds) * quantity / 100);
    const options = addonNames(addonIds);
    const line = `${index + 1}. ${item.name} × ${quantity} = ${sum}`;
    return options ? `${line}\n   Добавки: ${options}` : line;
  });
  return [
    "Заказ в «Очаг»",
    "",
    ...lines,
    "",
    `Итого: ${rubles.format(cartTotal / 100)}`,
    `Имя: ${name}`,
    `Способ получения: ${isDelivery ? "Доставка" : "Самовывоз"}`,
    `Адрес: ${isDelivery ? address : "не требуется"}`,
    `Комментарий: ${orderComment.value.trim() || "—"}`,
  ].join("\n");
}

checkout.addEventListener("input", (event) => {
  if (event.target === customerName || event.target === deliveryAddress) clearFieldError(event.target);
  clearCheckoutFeedback();
});
fulfillment.addEventListener("change", syncDeliveryField);
syncDeliveryField();

checkout.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = buildOrderText();
  if (!text) return;

  if ([...text].length > telegramDraftLimit) {
    showCheckoutStatus("Заказ слишком длинный для черновика Telegram. Сократите комментарий или скопируйте заказ целиком.");
    return;
  }

  window.open(`https://t.me/mkhsem?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  showCheckoutStatus('Нажмите "Отправить" в Telegram');
});

copyOrder.addEventListener("click", async () => {
  const text = buildOrderText();
  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
    showCheckoutStatus("Текст заказа скопирован.");
    return;
  } catch {
    // При открытии файла и в некоторых браузерах Clipboard API может быть недоступен.
  }

  copyText.value = text;
  manualCopy.hidden = false;
  copyText.focus();
  copyText.select();
  try {
    if (document.execCommand("copy")) {
      manualCopy.hidden = true;
      copyOrder.focus();
      showCheckoutStatus("Текст заказа скопирован.");
      return;
    }
  } catch {
    // Оставляем выделенный текст для ручного копирования.
  }
  showCheckoutStatus("Скопируйте выделенный текст заказа вручную.");
});

for (const [id, items] of Object.entries(MENU)) {
  const category = document.getElementById(id);
  const rail = category.querySelector(".menu-items");
  rail.replaceChildren(...items.map((item) => renderMenuItem(item, id)));
  if (items.length > 1) addRailControls(category, rail);
}
trackMenuCategory();
orderClear.addEventListener("click", () => {
  if (!cart.size) return;
  cart.clear();
  saveCart();
  renderCart();
  feedback.textContent = "Корзина очищена.";
  orderTitle.focus({ preventScroll: true });
});
renderCart();

const hearth = document.querySelector(".hero");
const hearthFilter = document.querySelector("#hearth-filter-source");
const hearthMotion = matchMedia("(prefers-reduced-motion: reduce)");
let hearthVisible = false;

function updateHearthMotion() {
  const active = hearthVisible && !document.hidden && !hearthMotion.matches;
  hearth.classList.toggle("is-heating", active);
  if (active) hearthFilter.unpauseAnimations?.();
  else hearthFilter.pauseAnimations?.();
}

new IntersectionObserver(([entry]) => {
  hearthVisible = entry.isIntersecting;
  updateHearthMotion();
}).observe(document.querySelector(".wordmark-stage"));
hearthMotion.addEventListener("change", updateHearthMotion);
document.addEventListener("visibilitychange", updateHearthMotion);
updateHearthMotion();
