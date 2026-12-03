/**
 * The only JavaScript of the theme: the parts of a YouCan store that can't work with plain forms.
 * Cart and upsell actions go through youcanjs (https://github.com/youcan-shop/youcan-js),
 * loaded before this file in `snippets/head.liquid`.
 *
 * - <product-form>   variant selection, add to cart and bundles
 * - <cart-items>     cart quantities and removal
 * - <upsell-offer>   post-purchase upsell answer
 * - <address-fields> country and region selects of customer addresses
 */

const strings = window.theme?.strings ?? {};

/** Formats an amount close to the `money` filter, with the store currency YouCan sets on `window.Dotshop`. */
function formatMoney(amount) {
  const locale = document.documentElement.lang || "en";
  const digits = Number.isInteger(amount) ? 0 : 2;
  const value = new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amount);
  const currency = window.Dotshop?.currency ?? "";
  const currencyFirst = new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }).formatToParts(1)[0].type === "currency";
  return currencyFirst ? `${currency} ${value}`.trim() : `${value} ${currency}`.trim();
}

class ProductForm extends HTMLElement {
  connectedCallback() {
    this.variants = JSON.parse(this.querySelector("[data-variants]")?.textContent || "[]");
    this.form = this.querySelector("form");

    this.addEventListener("change", (event) => {
      if (event.target.matches("[data-option]")) this.onOptionChange();
      if (event.target.matches("[data-bundle]")) this.onBundleChange();
    });
    this.form?.addEventListener("submit", (event) => {
      if (this.bundleId) this.buyBundle(event);
      else if (this.form.matches("[data-cart-form]")) this.addToCart(event);
    });
  }

  get bundleId() {
    return this.querySelector("[data-bundle]:checked")?.value;
  }

  /** The variant whose `variations` match every selected option. */
  get selectedVariant() {
    const options = [...this.querySelectorAll("[data-option]")];
    return this.variants.find((variant) => options.every((option) => variant.variations?.[option.dataset.option] === option.value));
  }

  onOptionChange() {
    const variant = this.selectedVariant;
    const button = this.querySelector("[data-buy-button]");

    button.disabled = !variant?.available;
    button.textContent = !variant ? strings.unavailable : variant.available ? button.dataset.label : strings.soldOut;
    if (!variant) return;

    this.querySelector("input[name='id']").value = variant.id;
    this.querySelector("[data-price]").textContent = formatMoney(variant.price);
    const compare = this.querySelector("[data-compare-price]");
    compare.hidden = !(variant.compare_at_price > variant.price);
    compare.textContent = compare.hidden ? "" : formatMoney(variant.compare_at_price);
  }

  /** A bundle has its own variants and quantity. The product fields are disabled, not hidden, so nothing moves. */
  onBundleChange() {
    this.querySelector("[data-product-fields]").disabled = Boolean(this.bundleId);
    if (!this.bundleId) return this.onOptionChange();
    const button = this.querySelector("[data-buy-button]");
    button.disabled = false;
    button.textContent = button.dataset.label;
  }

  addToCart(event) {
    const data = new FormData(this.form);
    this.submit(event, async () => {
      await youcanjs.cart.addItem({ productVariantId: data.get("id"), quantity: Number(data.get("quantity")) || 1 });
      window.location.href = window.theme.routes.cart;
    });
  }

  buyBundle(event) {
    const bundleId = this.bundleId;
    if (this.form.matches("[data-cart-form]")) {
      return this.submit(event, async () => {
        await youcanjs.cart.addItem({ bundleId, isBundle: true, quantity: 1 });
        window.location.href = window.theme.routes.cart;
      });
    }

    // Express checkout: post the checkout fields of the form with the bundle.
    const { id, quantity, ...fields } = Object.fromEntries(new FormData(this.form));
    this.submit(event, async () => {
      const response = await youcanjs.checkout.placeExpressCheckoutOrder({ bundleId, isBundle: true, quantity: 1, fields });
      let redirected = false;
      const redirect = (_, go) => ((redirected = true), go());
      response.onSuccess(redirect).onSkipShippingStep(redirect).onSkipPaymentStep(redirect);
      if (redirected) return;
      const messages = Object.values(response.data?.meta?.fields ?? {}).flat();
      throw new Error(messages.join(" ") || response.data?.detail || response.data?.message);
    });
  }

  /** Disables the buy button while `action` runs, and shows its error, if any. */
  async submit(event, action) {
    event.preventDefault();
    const button = this.querySelector("[data-buy-button]");
    const error = this.querySelector("[data-form-error]");

    button.disabled = true;
    error.hidden = true;
    try {
      await action();
    } catch (e) {
      error.textContent = e?.message || strings.error;
      error.hidden = false;
      button.disabled = false;
      clearTimeout(this.errorTimer);
      this.errorTimer = setTimeout(() => (error.hidden = true), 6000);
    }
  }
}

class CartItems extends HTMLElement {
  connectedCallback() {
    this.addEventListener("change", (event) => {
      const input = event.target.closest("[data-quantity]");
      if (!input) return;
      const quantity = Number(input.value);
      const { item, variant } = input.dataset;
      this.update(() =>
        quantity > 0
          ? youcanjs.cart.updateItem({ cartItemId: item, productVariantId: variant, quantity })
          : youcanjs.cart.removeItem({ cartItemId: item, productVariantId: variant }),
      );
    });

    this.addEventListener("click", (event) => {
      const button = event.target.closest("[data-remove]");
      if (!button) return;
      // Bundles list all their items: "id1,id2" and "variant1,variant2".
      const items = button.dataset.item.split(",");
      const variants = button.dataset.variant.split(",");
      this.update(async () => {
        for (const [index, cartItemId] of items.entries()) {
          await youcanjs.cart.removeItem({ cartItemId, productVariantId: variants[index] });
        }
      });
    });
  }

  /** Runs a cart change, then reloads the page to render the new cart. */
  async update(change) {
    this.setAttribute("aria-busy", "true");
    try {
      await change();
    } catch (e) {
      alert(e?.message || strings.error);
    }
    window.location.reload();
  }
}

class UpsellOffer extends HTMLElement {
  connectedCallback() {
    this.addEventListener("click", async (event) => {
      const button = event.target.closest("button[value]");
      if (!button) return;
      this.querySelectorAll("button").forEach((b) => (b.disabled = true));
      try {
        await youcanjs.upsell.answer({
          answer: button.value,
          product_offers: JSON.parse(this.querySelector("[data-offers]").textContent || "{}"),
          order_id: this.dataset.orderId,
          upsell_id: this.dataset.upsellId,
        });
        window.location.reload();
      } catch {
        window.location.href = `${window.youcan?.routes?.root ?? "/"}checkout/thankyou`;
      }
    });
  }
}

class AddressFields extends HTMLElement {
  async connectedCallback() {
    this.country = this.querySelector("[data-country-select]");
    this.region = this.querySelector("[data-region-select]");
    this.country.addEventListener("change", () => this.loadRegions());

    const { countries = [] } = (await youcanjs.misc.getStoreMarketCountries().catch(() => null)) ?? {};
    if (!countries.length) return;
    const current = this.dataset.country || countries[0].code;
    this.country.replaceChildren(...countries.map(({ code, name }) => new Option(name, code, false, code === current)));
    this.loadRegions(this.dataset.region);
  }

  async loadRegions(selected = "") {
    const { states = [] } = (await youcanjs.misc.getCountryRegions(this.country.value, document.documentElement.lang).catch(() => null)) ?? {};
    // Disabled rather than hidden when the country has no regions, so the fields below don't move.
    this.region.disabled = states.length === 0;
    this.region.replaceChildren(...states.map(({ name }) => new Option(name, name, false, name === selected)));
  }
}

customElements.define("product-form", ProductForm);
customElements.define("cart-items", CartItems);
customElements.define("upsell-offer", UpsellOffer);
customElements.define("address-fields", AddressFields);
