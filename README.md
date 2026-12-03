# YouCan Skeleton Theme

A minimal YouCan theme to start your own from.

## Getting started

Install the [YouCan CLI](https://docs.youcan.shop/themes/cli/get-started):

```bash
npm install -g @youcan/cli
```

Then create your theme and preview it:

```bash
youcan theme init my-theme -u https://github.com/youcan-shop/skeleton-theme
cd my-theme
youcan theme dev
```

| Command | What it does |
| --- | --- |
| `youcan theme dev` | Uploads the theme to your store as a development theme and previews your changes |
| `youcan theme check` | Checks the theme for errors |
| `youcan theme pack` | Packs the theme into a zip file to upload to a store |

## Structure

```
.
├── assets      # Static files: CSS, JavaScript, images and fonts
├── blocks      # Reusable, nestable components that sellers add to sections
├── config      # Theme settings and their saved values
├── layout      # The HTML wrapper around every page
├── locales     # Translations for the storefront and the theme editor
├── sections    # Modular, customizable parts of a page
├── snippets    # Reusable pieces of Liquid
└── templates   # JSON files that list the sections of each page type
```

## Templates

Each page type has a JSON template in `templates/` that lists the sections it shows. The skeleton includes one template for every page a store needs: homepage, product, collection, collection list, search, cart, store pages, page not found, order confirmation, post-purchase offers, and the customer account pages.

The homepage shows a welcome screen with links to the documentation. Replace it with your own sections.

## Concepts

**Sections and blocks:** Sections are the building blocks of a page. Sections can accept blocks, which sellers add, remove and reorder in the theme editor. Blocks can contain other blocks.

**Settings:** Theme settings, like colors and fonts, are defined in `config/settings_schema.json`. Sections and blocks have their own settings in their `{% schema %}` tag.

**Styles:** Global styles are in `assets/base.css`. Styles that belong to one section or block live in its own `{% stylesheet %}` tag.

**Links:** Use `routes` and object URLs (`product.url`, `collection.url`) instead of hardcoded paths, so links keep working in every language.

**Translations.** The theme comes in English, French and Arabic. Storefront text lives in `locales/*.json`, and theme editor labels in `locales/*.schema.json`. Arabic pages are shown right to left.

## Shopping

The product page supports two shopping flows, chosen in Theme settings: adding to a cart, or ordering directly with an express checkout form. Product variants and bundles work in both.

## JavaScript

The theme uses very little JavaScript. `assets/theme.js` handles what plain forms can't: variant selection, cart updates, bundles, post-purchase offers and address fields, using [youcanjs](https://github.com/youcan-shop/youcan-js). Everything else uses plain forms and links.

## License

This project is licensed under the [MIT License](LICENSE).
