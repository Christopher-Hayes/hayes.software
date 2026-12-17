---
layout: layouts/post.html
title: seo_blog_pos_title
meta:
  desc: seo_blog_meta_desc
date: YYYY-MM-DD # Remember to put an actual date here
intro:
  image:
    light: /images/blog/slug/screenshot-1-light.png
    dark: /images/blog/slug/screenshot-1-dark.png
    alt: Screenshot of something
# Note when ai used to write post
aiassist: This post was was written in part by <a href='https://chat.openai.com' target='_blank'>ChatGPT</a>.
tags:
  - featured # Show on homepage
#  - ai
#  - automation
#  - linux
#  - node
#  - python
#  - webdev
---


Introduction paragraph goes here. Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.

## First h2 heading

Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.

```bash
code
```


![[seatle-emerald-maptoposter.png]]
*Above: While playing with the MapToPoster project, it got me thinking about lockfiles.*

I want to talk about supply chain attacks. It's a real risk every developer needs to consider.

You've heard about big packages like `chalk` shipping malware when their NPM account is compromised, or a PR adds a new library that turns out to be malware.

These feel fixable—NPM introduced new login requirements, so has GitHub. Just take a 2nd glance at new dependencies.

However, I realized there's a side to package security I rarely look at: **the lockfile.** You're probably already aware of how it ensures devs are all using the same package versions.

> *A PR adds a few more dependencies.*

![[Pasted image 20261018213158.png]]

> “Okay, I'll look do the responsible thing:
> 1. Open NPM or w/e registry to look at package popularity and history.'
> 2. From there, look for the source code, checking repo activity and account age.” 

![[Pasted image 20261018213938.png]]

> “Of course, the lockfile has 300 lines changed for version pinning and hashing.”

You could 100% confirm those 4 packages are trustworthy, and still get malware on your system when you test this PR.

Even after confirming those 4 packages are completely trustworthy, it's still possible for those packages to install malware.


However while looking at the source for a project I'm playing with, its package lock file got me thinking.

and it occurred to me um that there's a supply chain attack we don't hear about as much. And it turns out it has a name, **Lockfile Injection.** 






The lock file is used to ensure your libraries use a specific uh version of a library. And something that it can ensure your library uses is your your library comes from a specific URL.

```json
"@11ty/eleventy-utils@^1.0.1":
  version "1.0.2"
  resolved "https://registry.npmjs.org/@11ty/eleventy-utils/-/eleventy-utils-1.0.2.tgz"
  integrity sha512-Zy2leMK1DQR6Q6ZPSagv7QpJaAz9uVbb+RmVetYFp3foMeQtOSZx7w2u5daRFmP+PeNq9vO9H4xtBToYFWZwHA==
  dependencies:
    normalize-path "^3.0.0"
```

Here's the yarn dot lock entry for eleven D utiles. As you can see it specifies version. The URL, the hash, and dependencies. The hash is a security feature to prevent man-in-middle attacks. But 