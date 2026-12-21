// Wrapped in a block because classic scripts share top-level `const` names with script.js.
{
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const PLATE_FONT = "'Arial Narrow', 'Roboto Condensed', Arial, sans-serif";
  const DEFAULT_VIEWBOX = { x: 0, y: 0, width: 300, height: 150 };

  const svgRequests = new Map();
  const pageLoaded = new Promise(resolve => {
    if (document.readyState === 'complete') resolve();
    else window.addEventListener('load', resolve, { once: true });
  });
  const measureContext = document.createElement('canvas').getContext('2d');

  const template = document.createElement('template');
  template.innerHTML = `
    <style>
      :host {
        display: inline-block;
        width: 12rem;
        aspect-ratio: var(--plate-aspect, 2 / 1);
        vertical-align: middle;
        pointer-events: none;
      }
      :host([hidden]) { display: none; }

      button {
        all: unset;
        box-sizing: border-box;
        display: block;
        position: relative;
        width: 100%;
        height: 100%;
        cursor: pointer;
        pointer-events: auto;
        clip-path: inset(0 round 4% / 8%);
        background: var(--plate-placeholder, rgba(0, 0, 0, 0.08));
        transition: filter 0.15s ease, transform 0.3s ease;
      }
      button.loaded { background: none; }
      button:hover { transform: translateX(10px); }
      button:active { transform: translateX(10px) translateY(4px); }

      svg {
        position: absolute;
        inset: 0;
        display: block;
        width: 100%;
        height: 100%;
      }

      .ring {
        fill: none;
        stroke: var(--plate-focus, #2e5cb0);
        stroke-width: 8;
        opacity: 0;
      }
      button:focus-visible .ring { opacity: 1; }

      .label {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }

      @media (prefers-reduced-motion: reduce) {
        button { transition: none; }
      }
    </style>
    <button type="button" part="button">
      <svg aria-hidden="true">
        <g class="plate"></g>
        <text class="text" text-anchor="middle" dominant-baseline="central" font-weight="bold"></text>
        <rect class="ring"></rect>
      </svg>
      <span class="label"><slot></slot></span>
    </button>
  `;

  class PlateButton extends HTMLElement {
    static observedAttributes = ['src', 'text-color', 'text-box', 'label'];

    // Waits for the page's load event, so plate images never compete with the page itself.
    static loadSvg(url) {
      const key = new URL(url, document.baseURI).href;
      if (!svgRequests.has(key)) {
        svgRequests.set(key, pageLoaded
          .then(() => fetch(key, { priority: 'low' }))
          .then(response => {
            if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
            return response.text();
          }));
      }
      return svgRequests.get(key);
    }

    #button;
    #svg;
    #plate;
    #text;
    #ring;
    #markup = null;
    #viewBox = DEFAULT_VIEWBOX;
    #loadToken = 0;

    constructor() {
      super();
      const root = this.attachShadow({ mode: 'open', delegatesFocus: true });
      root.append(template.content.cloneNode(true));

      this.#button = root.querySelector('button');
      this.#svg = root.querySelector('svg');
      this.#plate = root.querySelector('.plate');
      this.#text = root.querySelector('.text');
      this.#ring = root.querySelector('.ring');

      this.#applyViewBox(DEFAULT_VIEWBOX);
      this.#applyOutline(null);
      new MutationObserver(() => this.#renderText())
        .observe(this, { childList: true, characterData: true, subtree: true });
    }

    connectedCallback() {
      this.#renderText();
    }

    attributeChangedCallback(name) {
      if (name === 'src') this.#loadSrc();
      else if (name === 'label') this.#applyLabel();
      else this.#renderText();
    }

    get svg() {
      return this.#markup;
    }

    set svg(markup) {
      this.#markup = markup;
      const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
      const source = doc.documentElement;
      if (source.nodeName !== 'svg' || doc.querySelector('parsererror')) {
        console.warn('<plate-button> was given markup that is not an SVG');
        return;
      }

      this.#applyViewBox(readViewBox(source));
      this.#plate.replaceChildren(...[...source.childNodes].map(node => document.importNode(node, true)));
      this.#applyOutline(source.querySelector('rect'));
      this.#button.classList.add('loaded');
      this.#renderText();
    }

    #loadSrc() {
      const src = this.getAttribute('src');
      const token = ++this.#loadToken;
      if (!src) return;
      PlateButton.loadSvg(src)
        .then(markup => {
          if (token === this.#loadToken) this.svg = markup;
        })
        .catch(err => console.warn(`<plate-button> could not load ${src}: ${err.message}`));
    }

    #applyLabel() {
      const label = this.getAttribute('label');
      if (label) this.#button.setAttribute( );
      else this.#button.removeAttribute('aria-label');
    }

    #applyViewBox(vb) {
      this.#viewBox = vb;
      this.#svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.width} ${vb.height}`);
      this.style.setProperty('--plate-aspect', `${vb.width} / ${vb.height}`);
    }

    // The plate's first <rect> is its outer edge in every generated plate SVG.
    #applyOutline(rect) {
      const vb = this.#viewBox;
      const box = rect
        ? {
            x: number(rect, 'x', vb.x),
            y: number(rect, 'y', vb.y),
            width: number(rect, 'width', vb.width),
            height: number(rect, 'height', vb.height),
          }
        : vb;
      const rx = rect ? number(rect, 'rx', number(rect, 'ry', 0)) : 0;
      const ry = rect ? number(rect, 'ry', rx) : 0;

      const pct = (value, total) => `${(value / total) * 100}%`;
      this.#button.style.clipPath = `inset(${[
        pct(box.y - vb.y, vb.height),
        pct(vb.x + vb.width - box.x - box.width, vb.width),
        pct(vb.y + vb.height - box.y - box.height, vb.height),
        pct(box.x - vb.x, vb.width),
      ].join(' ')} round ${pct(rx, vb.width)} / ${pct(ry, vb.height)})`;

      for (const [attr, value] of Object.entries({ ...box, rx, ry })) {
        this.#ring.setAttribute(attr, value);
      }
    }

    #textBox() {
      const parts = (this.getAttribute('text-box') ?? '').trim().split(/[\s,]+/).map(Number);
      if (parts.length === 4 && parts.every(Number.isFinite)) {
        const [x, y, width, height] = parts;
        return { x, y, width, height };
      }
      const vb = this.#viewBox;
      return {
        x: vb.x + vb.width * 0.07,
        y: vb.y + vb.height * 0.3,
        width: vb.width * 0.86,
        height: vb.height * 0.48,
      };
    }

    #renderText() {
      const text = this.textContent.trim().replace(/\s+/g, ' ').toUpperCase();
      const box = this.#textBox();
      const fontSize = box.height * 0.85;
      const el = this.#text;

      el.setAttribute('x', box.x + box.width / 2);
      el.setAttribute('y', box.y + box.height / 2);
      el.setAttribute('font-family', PLATE_FONT);
      el.setAttribute('font-size', fontSize);
      el.setAttribute('fill', this.getAttribute('text-color') || '#111111');
      el.textContent = text;

      // Measured with a canvas so it works while the button is hidden (e.g. in a closed menu).
      measureContext.font = `bold ${fontSize}px ${PLATE_FONT}`;
      if (measureContext.measureText(text).width > box.width) {
        el.setAttribute('textLength', box.width);
        el.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      } else {
        el.removeAttribute('textLength');
        el.removeAttribute('lengthAdjust');
      }
    }
  }

  function readViewBox(svg) {
    const parts = (svg.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite)) {
      const [x, y, width, height] = parts;
      return { x, y, width, height };
    }
    return {
      x: 0,
      y: 0,
      width: parseFloat(svg.getAttribute('width')) || DEFAULT_VIEWBOX.width,
      height: parseFloat(svg.getAttribute('height')) || DEFAULT_VIEWBOX.height,
    };
  }

  function number(el, attr, fallback) {
    const value = parseFloat(el.getAttribute(attr));
    return Number.isFinite(value) ? value : fallback;
  }

  customElements.define('plate-button', PlateButton);
  window.PlateButton = PlateButton;
}
