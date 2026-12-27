const fs = require('fs')
const path = require('path')
const { getSpeedlifyComponent } = require('./src/speedlify.js')
const eleventyAutoCacheBuster = require('eleventy-auto-cache-buster')
const markdownIt = require('markdown-it')
const { imageSize } = require('image-size')

const html = String.raw
const md = markdownIt({ html: true })

// Resolve a site-root-relative image URL (e.g. "/images/blog/x.webp") to a
// file on disk and read its intrinsic dimensions, so <img> tags can carry
// real width/height attributes. Browsers use those to reserve layout space
// before the image loads, preventing CLS - a percentage width like "100%"
// is invalid on the attribute and is ignored entirely.
// Images live under either src/images or src/public/images depending on
// which passthrough copy put them there; both land at the same /images/ URL.
function getImageDimensions(srcUrl) {
  if (!srcUrl || /^https?:\/\//.test(srcUrl)) return null

  const rel = srcUrl.replace(/^\//, '').split('?')[0]
  const candidates = [
    path.join(__dirname, 'src', rel),
    path.join(__dirname, 'src/public', rel),
  ]

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      try {
        return imageSize(fs.readFileSync(candidate))
      } catch (error) {
        console.warn(
          `Warning: Could not read dimensions for "${srcUrl}": ${error.message}`,
        )
        return null
      }
    }
  }

  console.warn(
    `Warning: Could not find image on disk for "${srcUrl}" - no width/height attributes will be added.`,
  )
  return null
}

// Tagged template literal for Tailwind CSS classes
// Enables IntelliSense for Tailwind classes in Lit components
function tw(strings, ...values) {
  return strings.reduce((result, str, i) => {
    return result + str + (values[i] ?? '')
  }, '')
}

const defaultLinkOpen =
  md.renderer.rules.link_open ||
  ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options))

const REL_ME_LINKS = [
  'https://github.com/Christopher-Hayes',
  'https://codeberg.org/chris-hayes',
]

md.renderer.rules.link_open = function (tokens, idx, options, env, self) {
  const href = tokens[idx].attrGet('href') || ''
  const target = /^https?:\/\//.test(href) ? '_blank' : '_self'

  if (REL_ME_LINKS.includes(href)) {
    tokens[idx].attrSet('rel', 'me')
  }

  if (target === '_blank') {
    tokens[idx].attrSet('target', '_blank')
    tokens[idx].attrSet('rel', (tokens[idx].attrGet('rel') || '') + ' noopener')
  }

  return (
    defaultLinkOpen(tokens, idx, options, env, self) +
    '<span class="link-text">'
  )
}

md.renderer.rules.link_close = function (tokens, idx, options, env, self) {
  let icon = '#logo-square'

  // href is on the link_open token, not link_close — walk back to find it
  let i = idx
  while (i >= 0 && tokens[i].type !== 'link_open') i--
  const href = i >= 0 ? tokens[i].attrGet('href') : ''

  if (/^https?:\/\/en\.wikipedia\.org/.test(href)) {
    icon = '#wikipedia-logo'
  } else if (/^https?:\/\/codeberg\.org/.test(href)) {
    icon = '#codeberg-logo'
  } else if (/^https?:\/\/github\.com/.test(href)) {
    icon = '#github-logo'
  } else if (/^https?:\/\/nutmeg\.social/.test(href)) {
    icon = '#mastodon-logo'
  } else if (/^https?:\/\//.test(href)) {
    icon = '#icon-external'
  }

  // Every icon except the internal-link default means this link opens in a
  // new tab (see link_open above) - say so for screen reader users, who get
  // no benefit from the visual icon that signals this to everyone else.
  const opensNewWindow = icon !== '#logo-square'

  return html`</span>
    <span class="link-icon">
      <svg aria-hidden="true" focusable="false">
        <use href="${icon}"/>
      </svg>
    </span>
    ${
      opensNewWindow
        ? '<span class="sr-only"> (opens in a new window)</span>'
        : ''
    }
  </a>`
}

module.exports = function (config) {
  config.addPlugin(eleventyAutoCacheBuster)
  config.setLibrary('md', md)

  config.setLiquidOptions({
    dynamicPartials: true,
  })

  // The icon sprite in base.html defines every icon symbol used anywhere on
  // the site, inlined on every single page regardless of which icons that
  // page actually uses. This trims each page's copy down to just the
  // symbols its own markup references.
  //
  // Safe for the SPA router in main-on-ready.js: that router fetches full
  // HTML documents (each carrying its own correctly-subsetted sprite) and
  // merges in any symbols the incoming page needs that the current one
  // doesn't already have - see the "icon-sprite" handling in showPage().
  config.addTransform('subset-icon-sprite', function (content, outputPath) {
    if (!outputPath || !outputPath.endsWith('.html')) {
      return content
    }

    const spriteMatch = content.match(
      /<svg id="icon-sprite"[^>]*>([\s\S]*?)<\/svg>/,
    )
    if (!spriteMatch) {
      return content
    }

    const [fullSprite, spriteInner] = spriteMatch
    const restOfPage = content.replace(fullSprite, '')

    const usedIds = new Set()
    for (const m of restOfPage.matchAll(/(?:xlink:href|href)="#([\w-]+)"/g)) {
      usedIds.add(m[1])
    }

    const keptSymbols = spriteInner
      .match(/<symbol\b[^]*?<\/symbol>/g)
      ?.filter((symbol) => {
        const idMatch = symbol.match(/id="([\w-]+)"/)
        return idMatch && usedIds.has(idMatch[1])
      })

    if (!keptSymbols) {
      return content
    }

    const subsetSprite = fullSprite.replace(spriteInner, keptSymbols.join('\n'))
    return content.replace(fullSprite, subsetSprite)
  })

  config.addShortcode('link', function (href, text) {
    let icon = '#logo-square'
    const rel = REL_ME_LINKS.includes(href)
      ? 'me'
      : /^https?:\/\//.test(href)
      ? 'noopener'
      : ''
    const target = /^https?:\/\//.test(href) ? '_blank' : '_self'

    if (/^https?:\/\/en\.wikipedia\.org/.test(href)) {
      icon = '#wikipedia-logo'
    } else if (/^https?:\/\/codeberg\.org/.test(href)) {
      icon = '#codeberg-logo'
    } else if (/^https?:\/\/github\.com/.test(href)) {
      icon = '#github-logo'
    } else if (
      /^https?:\/\/nutmeg\.social/.test(href) ||
      /^https?:\/\/mastodon\.social/.test(href) ||
      /^https?:\/\/mastodon\.art/.test(href)
    ) {
      icon = '#mastodon-logo'
    } else if (/^https?:\/\/pixelfed\.social/.test(href)) {
      icon = '#pixelfed-logo'
    } else if (/^https?:\/\/bookwyrm\.social/.test(href)) {
      icon = '#bookwyrm-logo'
    } else if (/^https?:\/\//.test(href)) {
      icon = '#icon-external'
    }

    return html`<a
      href="${href}"
      target="${target}"
      rel="${rel}"
      class="box-link no-prose"
    >
      <span class="link-text"> ${text} </span>
      <span class="link-icon">
        <svg aria-hidden="true" focusable="false">
          <use href="${icon}" />
        </svg>
      </span>
    </a>`
  })

  config.addShortcode('figure', function (src, alt, hideBorder = false) {
    const renderedAlt = md.render(alt)
    const dims = getImageDimensions(src)

    // The figcaption below always fully describes this image, so alt=""
    // avoids reading the same description twice - screen readers announce
    // the visible figcaption text right after this image regardless. This
    // also sidesteps "alt" ever containing raw markdown syntax, since only
    // the figcaption renders it now.
    return html`<figure
      x-data="{ showImageOverlay() { this.$dispatch('show-image-overlay', this.$refs.img.currentSrc); } }"
      class="group relative"
    >
      <picture>
        <source srcset="${src}" media="(prefers-color-scheme: light)" />
        <img
          x-ref="img"
          src="${src}"
          alt=""
          ${dims ? `width="${dims.width}" height="${dims.height}"` : ''}
          class="mx-0 mt-24 mb-20 h-full w-full object-cover object-center transition-opacity ${hideBorder
            ? ''
            : 'border-2 border-border'} transform scale-105 md:scale-150"
          loading="lazy"
        />
      </picture>
      <figcaption
        class="-mb-3 -mt-0 flex w-full gap-4 pr-4 text-justify text-xs"
        style="right: ${hideBorder ? '-30rem' : '-34rem'}"
      >
          <svg
            class="mt-8 h-16 w-16 text-fg-highlight"
            xmlns="http://www.w3.org/2000/svg"
            xml:space="preserve"
            viewBox="0 0 5.497 5.184"
          >
            <g style="fill:currentColor;">
              <path
                d="M2597.144 3405.453c-.021.08 0 .17-.013.254 0 .045-.013.128.058.112h.45c0 .13 0 .263.013.393.03.043.103.013.15.022.07-.013.145.013.212-.013.022-.082 0-.174.013-.26v-.503c-.03-.044-.104-.013-.15-.021-.238 0-.477-.013-.713 0h-.013zm.513 4.185c-.02.082 0 .173-.013.26v.33c-.163 0-.33-.013-.492 0-.044.03-.013.103-.022.15 0 .073-.013.151.013.222.082.02.174 0 .26.013h.598c.044-.03.013-.103.021-.151v-.808c-.03-.044-.102-.013-.15-.02-.07.012-.145-.014-.212.012zm-4.793 0c-.022.082 0 .173-.013.26v.693c.03.044.103.013.15.02h.713c.044-.031.013-.102.021-.15 0-.072.013-.15-.013-.221-.082-.022-.173 0-.26-.013h-.235v-.578c-.03-.044-.104-.013-.15-.02-.073.012-.152-.014-.222.012zm0-4.185c-.022.082 0 .174-.013.26v.503c.03.044.103.013.15.02.074-.013.151.013.222-.013.02-.082 0-.174.013-.26.014-.046-.03-.15.029-.15h.454c.044-.03.013-.103.022-.15 0-.07.013-.145-.013-.212-.082-.02-.174 0-.26-.013-.199 0-.4-.013-.598 0h-.013z"
                style="fill:currentColor;fill-opacity:1;stroke:none;stroke-width:.0102442;stroke-linecap:square;stroke-dasharray:none;stroke-dashoffset:0;paint-order:fill markers stroke"
                transform="translate(-2592.683 -3405.431)"
              />
              <path
                d="M2593.838 3408.935q-.133.133-.259.185-.122.052-.285.052-.285 0-.448-.17-.163-.174-.163-.463 0-.319.233-.475.237-.155.719-.155h.13V3407.827q0-.1-.086-.144-.08-.048-.255-.048-.145 0-.27.026-.127.022-.297.085v-.581q.152-.044.322-.067.17-.022.36-.022.518 0 .737.222.222.223.222.726v1.108h-.574l-.074-.193zm-.155-.648q-.152 0-.223.048-.067.048-.067.166 0 .09.044.137.044.048.123.048.08 0 .159-.037.082-.04.111-.093v-.27zm2.287-2.086v2.93h-.741v-2.93zm2.21 2.882q-.123.044-.257.063-.133.022-.274.022-.378 0-.596-.196-.215-.2-.215-.549v-.755h-.326v-.556h.326v-.533h.741v.533h.563v.556h-.563v.518q0 .2.059.274.063.07.211.07.063 0 .145-.01.085-.016.185-.042z"
                aria-label="alt"
                style='font-weight:700;font-size:3.70417px;line-height:1.2;font-family:Luciole;-inkscape-font-specification:"Luciole Bold";text-align:center;letter-spacing:.171979px;word-spacing:0;text-anchor:middle;stroke:url(#swatch91);stroke-width:0;stroke-linecap:square;paint-order:fill markers stroke'
                transform="translate(-2592.683 -3405.431)"
              />
            </g>
          </svg>
        <div class="flex flex-col items-start gap-1">
          <div
            class="prose prose-sm text-fg prose-strong:text-fg dark:prose-strong:text-fg-highlight"
          >
            ${renderedAlt.trim()}
          </div>
          <button
            @click="showImageOverlay()"
            class="border border-fg dark:border-bg-raised px-3 pb-1 pt-2 text-fg dark:text-fg-highlight hover:text-fg hover:border-fg hover:bg-primary dark:hover:border-bg dark:hover:bg-primary dark:hover:text-bg focus:text-fg focus:border-fg focus:bg-primary dark:focus:border-bg dark:focus:bg-primary dark:focus:text-bg"
          >
            Enbiggen image
          </button>
        </div>
      </figcaption>
    </figure>`
  })

  config.addShortcode(
    'figureThemed',
    function (srcLight, srcDark, alt, hideBorder = false) {
      if (!alt) {
        console.warn(
          `Warning: Missing alt text for image with src "${srcLight}". Please provide alt text for accessibility.`,
        )
      }

      const renderedAlt = md.render(alt)
      // srcLight is the <img> fallback src, so its dimensions are the ones
      // that matter for the browser's aspect-ratio reservation.
      const dims = getImageDimensions(srcLight)

      // See the 'figure' shortcode above for why this is alt="" rather than
      // alt="${alt}" - the figcaption below already fully describes the
      // image, so a non-empty alt here would just be read out twice.
      return html`<figure
        x-data="{ showImageOverlay() { this.$dispatch('show-image-overlay', this.$refs.img.currentSrc); } }"
        class="group relative"
      >
        <picture>
          <source srcset="${srcDark}" media="(prefers-color-scheme: dark)" />
          <source srcset="${srcLight}" media="(prefers-color-scheme: light)" />
          <img
            x-ref="img"
            src="${srcLight}"
            alt=""
            ${dims ? `width="${dims.width}" height="${dims.height}"` : ''}
            class="mx-0 my-20 h-full w-full object-cover object-center transition-opacity ${hideBorder
              ? ''
              : 'border-2 border-border'} transform scale-105 md:scale-125"
            loading="lazy"
          />
        </picture>
        <figcaption
          class="-mb-3 -mt-0 flex w-full gap-4 pr-4 text-justify text-xs"
          style="right: ${hideBorder ? '-30rem' : '-34rem'};"
        >
          <svg
            class="mt-8 h-16 w-16 text-fg-highlight"
            xmlns="http://www.w3.org/2000/svg"
            xml:space="preserve"
            viewBox="0 0 5.497 5.184"
          >
            <g style="fill:currentColor;">
              <path
                d="M2597.144 3405.453c-.021.08 0 .17-.013.254 0 .045-.013.128.058.112h.45c0 .13 0 .263.013.393.03.043.103.013.15.022.07-.013.145.013.212-.013.022-.082 0-.174.013-.26v-.503c-.03-.044-.104-.013-.15-.021-.238 0-.477-.013-.713 0h-.013zm.513 4.185c-.02.082 0 .173-.013.26v.33c-.163 0-.33-.013-.492 0-.044.03-.013.103-.022.15 0 .073-.013.151.013.222.082.02.174 0 .26.013h.598c.044-.03.013-.103.021-.151v-.808c-.03-.044-.102-.013-.15-.02-.07.012-.145-.014-.212.012zm-4.793 0c-.022.082 0 .173-.013.26v.693c.03.044.103.013.15.02h.713c.044-.031.013-.102.021-.15 0-.072.013-.15-.013-.221-.082-.022-.173 0-.26-.013h-.235v-.578c-.03-.044-.104-.013-.15-.02-.073.012-.152-.014-.222.012zm0-4.185c-.022.082 0 .174-.013.26v.503c.03.044.103.013.15.02.074-.013.151.013.222-.013.02-.082 0-.174.013-.26.014-.046-.03-.15.029-.15h.454c.044-.03.013-.103.022-.15 0-.07.013-.145-.013-.212-.082-.02-.174 0-.26-.013-.199 0-.4-.013-.598 0h-.013z"
                style="fill:currentColor;fill-opacity:1;stroke:none;stroke-width:.0102442;stroke-linecap:square;stroke-dasharray:none;stroke-dashoffset:0;paint-order:fill markers stroke"
                transform="translate(-2592.683 -3405.431)"
              />
              <path
                d="M2593.838 3408.935q-.133.133-.259.185-.122.052-.285.052-.285 0-.448-.17-.163-.174-.163-.463 0-.319.233-.475.237-.155.719-.155h.13V3407.827q0-.1-.086-.144-.08-.048-.255-.048-.145 0-.27.026-.127.022-.297.085v-.581q.152-.044.322-.067.17-.022.36-.022.518 0 .737.222.222.223.222.726v1.108h-.574l-.074-.193zm-.155-.648q-.152 0-.223.048-.067.048-.067.166 0 .09.044.137.044.048.123.048.08 0 .159-.037.082-.04.111-.093v-.27zm2.287-2.086v2.93h-.741v-2.93zm2.21 2.882q-.123.044-.257.063-.133.022-.274.022-.378 0-.596-.196-.215-.2-.215-.549v-.755h-.326v-.556h.326v-.533h.741v.533h.563v.556h-.563v.518q0 .2.059.274.063.07.211.07.063 0 .145-.01.085-.016.185-.042z"
                aria-label="alt"
                style='font-weight:700;font-size:3.70417px;line-height:1.2;font-family:Luciole;-inkscape-font-specification:"Luciole Bold";text-align:center;letter-spacing:.171979px;word-spacing:0;text-anchor:middle;stroke:url(#swatch91);stroke-width:0;stroke-linecap:square;paint-order:fill markers stroke'
                transform="translate(-2592.683 -3405.431)"
              />
            </g>
          </svg>
          <div class="flex flex-col items-start gap-1">
            <div
              class="prose prose-sm text-fg prose-strong:text-fg dark:prose-strong:text-fg-highlight"
            >
              ${renderedAlt.trim()}
            </div>
            <button
              @click="showImageOverlay()"
              class="border border-fg dark:border-bg-raised px-3 pb-1 pt-2 text-fg dark:text-fg-highlight hover:text-fg hover:border-fg hover:bg-primary dark:hover:border-bg dark:hover:bg-primary dark:hover:text-bg focus:text-fg focus:border-fg focus:bg-primary dark:focus:border-bg dark:focus:bg-primary dark:focus:text-bg"
            >
              Enbiggen image
            </button>
          </div>
        </figcaption>
      </figure>`
    },
  )

  // A note in the left margin on wide screens, inline everywhere else.
  // Usage: {% sidenote "optional-id" %}Markdown text{% endsidenote %}
  config.addPairedShortcode('sidenote', function (content, id = '') {
    // Kept on one line: markdown processes this output again, and blank or
    // indented lines would break it out of the HTML block.
    return `<aside class="sidenote"${
      id ? ` id="${id}"` : ''
    }>${md.render(content.trim()).trim()}</aside>`
  })

  config.addShortcode('video', function (src, caption = '') {
    if (!caption) {
      console.warn(
        `Warning: Missing caption for video "${src}". Please provide a caption for accessibility.`,
      )
    }
    const renderedCaption = caption ? md.render(caption) : ''

    return html`<figure
      class="group relative"
      x-data="{
        isPlaying: true,
        togglePlayPause() {
          if (this.isPlaying) {
            $refs.video.pause();
          } else {
            $refs.video.play();
          }
          this.isPlaying = !this.isPlaying;
        },
        showVideoOverlay() {
          this.$dispatch('show-video-overlay', '${src}');
          $refs.video.pause();
        },
        init() {
          const observer = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting) {
              if (!$refs.video.src) {
                $refs.video.src = '${src}';
                observer.disconnect();
              }
            }
          });
          observer.observe($refs.video);
        },
      }"
      @hide-video-overlay.window="$refs.video.play()"
    >
      <video
        class="m-0 my-20 w-full h-full object-cover object-center border-2 border-border transform scale-105 md:scale-150"
        autoplay
        loop
        muted
        playsinline
        x-ref="video"
      ></video>
      <figcaption
        class="-mb-3 -mt-0 flex w-full gap-4 pr-4 text-justify text-xs"
        style="right: -34rem;"
      >
        <div class="flex flex-col items-start gap-1">
          ${renderedCaption
            ? html`<div
                class="prose prose-sm text-fg-muted prose-strong:text-fg dark:prose-strong:text-fg-highlight"
              >
                ${renderedCaption.trim()}
              </div>`
            : ''}
          <div class="flex gap-2">
            <button
              @click="togglePlayPause()"
              class="border border-fg dark:border-bg-raised px-3 pb-1 pt-2 text-fg dark:text-fg-highlight hover:text-fg hover:border-fg hover:bg-primary dark:hover:border-bg dark:hover:bg-primary dark:hover:text-bg focus:text-fg focus:border-fg focus:bg-primary dark:focus:border-bg dark:focus:bg-primary dark:focus:text-bg"
            >
              <span x-text="isPlaying ? 'Pause' : 'Play'">Pause</span>
            </button>
            <button
              @click="showVideoOverlay()"
              class="border border-fg dark:border-bg-raised px-3 pb-1 pt-2 text-fg dark:text-fg-highlight hover:text-fg hover:border-fg hover:bg-primary dark:hover:border-bg dark:hover:bg-primary dark:hover:text-bg focus:text-fg focus:border-fg focus:bg-primary dark:focus:border-bg dark:focus:bg-primary dark:focus:text-bg"
            >
              Enbiggen video
            </button>
          </div>
        </div>
      </figcaption>
    </figure>`
  })

  config.addShortcode('forges', function () {
    const css = {
      card: tw`min-w-[27cqw] group block no-underline bg-bg-raised hover:bg-primary dark:hover:bg-fg hover:text-bg focus:bg-primary dark:focus:bg-fg focus:text-bg focus:relative focus:z-10  focus:outline-2 focus:outline-dashed focus:outline-fg focus:outline-none`,
    }

    return html`
      <div
        class="no-prose mt-2 -mb-4 w-full flex justify-center"
        style="container-type: inline-size;"
      >
        <div class="grow border-y border-border"></div>
        <social-wrapper
          class="grid grid-cols-2 md:grid-cols-3 border border-fg"
        >
          <a
            href="https://github.com/Christopher-Hayes"
            target="_blank"
            rel="noopener"
            class="${css.card}"
          >
            <div
              class="flex flex-col divide-y divide-fg dark:group-hover:divide-bg dark:group-focus:divide-bg"
            >
              <div class="flex">
                <svg
                  class="overflow-visible w-10 aspect-square m-0 px-1.5 text-fg dark:group-hover:text-bg dark:group-focus:text-bg"
                >
                  <use href="#github-logo" />
                </svg>
                <span
                  class="px-2 pt-1.5 pb-0.5 text-2xl md:text-3xl font-display text-fg border-l border-fg dark:group-hover:border-bg dark:group-focus:border-bg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
                  >GitHub</span
                >
              </div>
              <div
                class="px-2 pt-1 text-lg font-sharpie uppercase text-fg leading-snug group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
              >
                <span
                  class="text-fg-highlight group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
                  >@Christopher-Hayes</span
                >
              </div>
              <div
                class="font-sharpie uppercase flex divide-x divide-fg dark:group-hover:divide-bg dark:group-focus:divide-bg text-base"
              >
                <div
                  class="px-2 pt-0.5 text-fg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
                >
                  94 repos
                </div>
                <div
                  class="grow px-2 pt-0.5 text-end text-fg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
                >
                  311 stars
                </div>
              </div>
            </div>
          </a>
          <a
            href="https://codeberg.org/Chris-Hayes"
            target="_blank"
            rel="noopener"
            class="${css.card} border-l border-fg"
          >
            <div
              class="h-full flex flex-col divide-y divide-fg dark:group-hover:divide-bg dark:group-focus:divide-bg"
            >
              <div class="flex items-center">
                <svg
                  class="overflow-visible w-10 aspect-square m-0 px-1.5 text-fg dark:group-hover:text-bg dark:group-focus:text-bg"
                >
                  <use href="#codeberg-logo" />
                </svg>
                <span
                  class="px-2 pt-1.5 pb-0.5 text-2xl md:text-3xl font-display text-fg border-l border-fg dark:group-hover:border-bg dark:group-focus:border-bg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
                  >Codeberg</span
                >
              </div>
              <div
                class="grow flex items-center px-2 pt-1 text-lg font-sharpie uppercase leading-snug text-fg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
              >
                <span
                  class="text-fg-highlight group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
                  >@Chris-Hayes</span
                >
              </div>
              <div
                class="font-sharpie uppercase flex divide-x divide-fg dark:group-hover:divide-bg dark:group-focus:divide-bg text-base text-fg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
              >
                <div class="px-2 pt-0.5">6 repos</div>
                <div class="grow px-2 pt-0.5 text-end">1 star</div>
              </div>
            </div>
          </a>
          <a
            href="https://gitlab.com/Chris-Hayes"
            target="_blank"
            rel="noopener"
            class="${css.card} border-t md:border-t-0 md:border-l border-fg"
          >
            <div
              class="h-full flex flex-col divide-y divide-fg dark:group-hover:divide-bg dark:group-focus:divide-bg"
            >
              <div class="flex">
                <svg
                  class="overflow-visible w-10 aspect-square m-0 px-1.5 text-fg dark:group-hover:text-bg dark:group-focus:text-bg"
                >
                  <use href="#gitlab-logo" />
                </svg>
                <span
                  class="px-2 pt-1.5 pb-0.5 text-2xl md:text-3xl font-display text-fg border-l border-fg dark:group-hover:border-bg dark:group-focus:border-bg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
                  >GitLab</span
                >
              </div>
              <div
                class="grow flex items-center px-2 pt-1 text-lg font-sharpie uppercase leading-snug text-fg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
              >
                <span
                  class="text-fg-highlight group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
                  >@Chris-Hayes</span
                >
              </div>
              <div
                class="font-sharpie uppercase flex divide-x divide-fg dark:group-hover:divide-bg dark:group-focus:divide-bg text-base text-fg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
              >
                <div class="px-2 pt-0.5">4 repos</div>
                <div class="grow px-2 pt-0.5 text-end">0 stars</div>
              </div>
            </div>
          </a>
          <!-- Mobile placeholder -->
          <div class="block md:hidden border-l border-fg border-t"></div>
        </social-wrapper>
        <div class="grow border-y border-border"></div>
      </div>
    `
  })

  config.addShortcode('social', function () {
    const css = {
      card: tw`group block no-underline bg-bg-raised hover:bg-primary dark:hover:bg-fg hover:text-bg focus:bg-primary dark:focus:bg-fg focus:text-bg  focus:relative focus:z-10  focus:outline-2 focus:outline-dashed focus:outline-fg focus:outline-none`,
    }

    return html`
      <div
        class="no-prose mt-2 -mb-4 w-full flex justify-center"
        style="container-type: inline-size;"
      >
        <div class="grow border-y border-border"></div>
        <social-wrapper
          class="grid grid-cols-2 md:grid-cols-3 dark:group-hover:divide-bg border border-fg"
        >
          <a
            href="https://nutmeg.social/@chris"
            target="_blank"
            rel="noopener"
            class="${css.card}"
          >
            <div
              class="h-full flex flex-col divide-y divide-fg dark:group-hover:divide-bg dark:group-focus:divide-bg"
            >
              <div class="flex items-center">
                <svg
                  class="overflow-visible w-10 h-7 aspect-square m-0 px-1.5 text-fg dark:group-hover:text-bg dark:group-focus:text-bg"
                >
                  <use href="#mastodon-logo" />
                </svg>
                <span
                  class="px-2 pt-1.5 pb-0.5 text-2xl md:text-3xl font-display text-fg border-l border-fg dark:group-hover:border-bg dark:group-focus:border-bg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
                  >Mastodon</span
                >
              </div>
              <div
                class="grow flex flex-wrap items-center content-center px-2 pt-1.5 pb-1 text-lg font-sharpie uppercase leading-[1.1] text-fg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
              >
                <span
                  class="text-fg-highlight group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
                  >@chris</span
                >@nutmeg.social
              </div>
              <div
                class="flex divide-x divide-fg dark:group-hover:divide-bg dark:group-focus:divide-bg text-base font-sharpie uppercase"
              >
                <div
                  class="px-2 pt-0.5 pb-0.5 text-fg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
                >
                  5.3k posts
                </div>
                <div
                  class="grow px-2 pt-0.5 pb-0.5 text-end text-fg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
                >
                  251 followers
                </div>
              </div>
            </div>
          </a>
          <a
            href="https://pixelfed.social/chris-hayes"
            target="_blank"
            rel="noopener"
            class="${css.card} border-l border-fg"
          >
            <div
              class="h-full flex flex-col divide-y divide-fg dark:group-hover:divide-bg dark:group-focus:divide-bg"
            >
              <div class="flex items-center">
                <svg
                  class="overflow-visible w-10 aspect-square m-0 px-1.5 text-fg dark:group-hover:text-bg dark:group-focus:text-bg"
                >
                  <use href="#pixelfed-logo" />
                </svg>
                <span
                  class="px-2 pt-1.5 pb-0.5 text-2xl md:text-3xl font-display text-fg border-l border-fg dark:group-hover:border-bg dark:group-focus:border-bg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
                  >Pixelfed</span
                >
              </div>
              <div
                class="grow flex flex-wrap items-center content-center px-2 pt-1.5 pb-1 text-lg font-sharpie uppercase leading-[1.1] text-fg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
              >
                <span
                  class="text-fg-highlight group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
                  >@chris-hayes</span
                >@pixelfed.social
              </div>
              <div
                class="flex divide-x divide-fg dark:group-hover:divide-bg dark:group-focus:divide-bg text-base font-sharpie uppercase text-fg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
              >
                <div class="px-2 pt-0.5 pb-0.5">29 posts</div>
                <div class="grow px-2 pt-0.5 pb-0.5 text-end">17 followers</div>
              </div>
            </div>
          </a>
          <a
            href="https://bookwyrm.social/user/chris-hayes"
            target="_blank"
            rel="noopener"
            class="${css.card} border-t border-fg md:border-t-0 md:border-l"
          >
            <div
              class="h-full flex flex-col divide-y divide-fg dark:group-hover:divide-bg dark:group-focus:divide-bg"
            >
              <div class="flex">
                <svg
                  class="overflow-visible w-10 aspect-square m-0 px-1.5 text-fg dark:group-hover:text-bg dark:group-focus:text-bg"
                >
                  <use href="#bookwyrm-logo" />
                </svg>
                <span
                  class="px-2 pt-1.5 pb-0.5 text-2xl md:text-3xl font-display text-fg border-l border-fg dark:group-hover:border-bg dark:group-focus:border-bg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
                  >BookWyrm</span
                >
              </div>
              <div
                class="grow flex flex-wrap items-center content-center px-2 pt-1.5 pb-1 text-lg font-sharpie uppercase leading-[1.1] text-fg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
              >
                <span
                  class="text-fg-highlight group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
                  >@chris-hayes</span
                >@bookwyrm.social
              </div>
              <div
                class="flex divide-x divide-fg dark:group-hover:divide-bg dark:group-focus:divide-bg text-base font-sharpie uppercase text-fg group-hover:text-fg dark:group-hover:text-bg group-focus:text-fg dark:group-focus:text-bg"
              >
                <div class="px-2 pt-0.5 pb-0.5">30 books</div>
                <div class="grow px-2 pt-0.5 pb-0.5 text-end">5 followers</div>
              </div>
            </div>
          </a>
          <!-- Mobile placeholder -->
          <div class="block md:hidden border-l border-fg border-t"></div>
        </social-wrapper>
        <div class="grow border-y border-border"></div>
      </div>
    `
  })

  // Read an image's intrinsic pixel size so templates can set real
  // width/height attributes (see getImageDimensions for why that matters).
  // Returns { width: 0, height: 0 } rather than null/undefined so a Liquid
  // template can always dot into .width/.height without erroring.
  config.addFilter('imageDimensions', (src) => {
    return getImageDimensions(src) || { width: 0, height: 0 }
  })

  // Blog tags
  config.addFilter('postTags', (posts) => {
    const blogPosts = posts.blog
    const allTags = Array.from(
      new Set(
        blogPosts
          .map((post) => post.data.tags)
          .reduce((acc, val) => acc.concat(val), []),
      ),
    )

    // Populate new array with tag info, sort by count
    const tagList = allTags
      .map((tag) => ({
        name: tag,
        count: posts[tag]?.length ?? 0,
      }))
      .filter((tag) => tag.count > 0)
    tagList.sort((a, b) => b.count - a.count)

    return tagList
  })

  // Projects tags
  config.addFilter('projectTags', (posts) => {
    const projectPosts = posts.projects
    const allTags = Array.from(
      new Set(
        projectPosts
          .map((post) => post.data.tags)
          .reduce((acc, val) => acc.concat(val), []),
      ),
    )

    // Populate new array with tag info, sort by count
    const tagList = allTags
      .map((tag) => ({
        name: tag,
        count: posts[tag]?.length ?? 0,
      }))
      .filter((tag) => tag.count > 0)
    tagList.sort((a, b) => b.count - a.count)

    return tagList
  })

  // Static assets to pass through
  config.addPassthroughCopy('./src/fonts')
  config.addPassthroughCopy('./src/images')
  config.addPassthroughCopy('./src/videos')
  config.addPassthroughCopy('./src/public')
  config.addPassthroughCopy('./src/styles')
  config.addPassthroughCopy('./src/scripts')
  config.addPassthroughCopy('./src/main-on-ready.js')
  config.addPassthroughCopy('./src/setup-utterances.js')

  config.addCollection('blog', function (collectionApi) {
    return collectionApi
      .getFilteredByGlob('./src/blog/*.md')
      .filter((item) => !item.data.archived)
      .sort(function (a, b) {
        return b.date - a.date
      })
  })

  config.addCollection('blog-archives', function (collectionApi) {
    return collectionApi
      .getAll()
      .filter((item) => item.data.archived)
      .sort(function (a, b) {
        return b.date - a.date
      })
  })

  config.addCollection('projects', function (collectionApi) {
    return collectionApi
      .getFilteredByGlob('./src/projects/*.md')
      .sort(function (a, b) {
        return b.date - a.date
      })
  })

  config.addGlobalData('speedlify', async () => {
    return await getSpeedlifyComponent()
  })

  return {
    dir: {
      input: 'src',
      output: '_site',
    },
    passthroughFileCopy: true,
    templateFormats: ['html', 'md', 'liquid'],
    htmlTemplateEngine: 'liquid',
    dataTemplateEngine: 'liquid',
    markdownTemplateEngine: 'liquid',
  }
}
