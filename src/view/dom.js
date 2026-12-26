export const $ = (id) => document.getElementById(id);

/** Make an element. Text only ever goes in as text. */
export function make(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/** Make an SVG element with these attributes. */
export function draw(tag, attributes = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  set(el, attributes);
  return el;
}

export function set(el, attributes) {
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
}

/** A row of buttons where one is pressed. */
export function segmented(box, options, onPick) {
  const buttons = options.map(({ id, name }) => {
    const button = make('button', '', name);
    button.type = 'button';
    button.dataset.id = id;
    button.addEventListener('click', () => onPick(id));
    return button;
  });
  box.replaceChildren(...buttons);
  return (id) => buttons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === id));
}

export function fillSelect(select, options) {
  select.replaceChildren(...options.map(({ id, name }) => {
    const option = make('option', '', name);
    option.value = id;
    return option;
  }));
}

/** Copy, and say so on the button for a moment. */
export async function copy(button, text) {
  const before = button.dataset.words ?? button.textContent;
  button.dataset.words = before;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Copy Blocked';
  }
  clearTimeout(button.timer);
  button.timer = setTimeout(() => (button.textContent = before), 1600);
}
