---
layout: layouts/post.html
title: Security in Silos
meta:
  desc: Using silos to secure my personal life as a strategy of damage mitigation.
date: 2026-12-27 # Remember to put an actual date here
#intro:
  #image:
    #light: /images/blog/slug/screenshot-1-light.png
    #dark: /images/blog/slug/screenshot-1-dark.png
    #alt: Screenshot of something
# Note when ai used to write post
aiassist: This post is 100% human written and edited.
tags:
  - featured # Show on homepage
  - security
---

A few years ago I changed how I _secure my personal life._ Systems of security is a concept I like to chew on. The more I thought about it, the more airtight security felt like I was holding back a wall of water.

You must plug each leak before it becomes a torrent, taking the whole dam down with you. I wanted a way to redirect the water, to _limit the damage_ a leak could do.

This led me to re-focus on ways to mitigate damage _when_ things go wrong. Today, _this work paid off_ when my credit card was stolen.

## Strategy

Any good plan has _multiple_ paths to success. To that end, I follow mitigation strategies for: _Payments,_ _Email,_ & _Env Secrets._

{% figure "/images/blog/secure-silos/tx-declined-lg.webp", "**Transaction Declined** message on a $21 charge. This is not the erratic and errant fraud prevention system of a bank. This is a virtual credit card doing its job.", false %}

### Single purpose credit cards

Because “Virtual Cards” are part of my strategy, this transaction was _“Declined”_ and I was _immediately notified._

I donate to [Feeding America](https://www.feedingamerica.org) and I have a _virtual card_ only for those donations, nothing else. Virtual cards are _“locked”_ to the first merchant to use the card.

When the attacker used the card _at a different merchant,_ it auto-declined the transaction. I use [Privacy.com.](https://privacy.com) It's free, so maybe not as private as the name suggests. But it's not the only option. _Your bank may offer virtual cards._

This also meant it was easier to find _how_ it was stolen.

{% sidenote "footnote-1" %}
**No online checkout is safe.** Every day a new retailer has malware, just peruse some of the posts from [Scott Helme](https://infosec.exchange/@ScottHelme)
{% endsidenote %}

It narrows the causes to a _card skimmer_ on Feeding America's donation page, a _data breach_ of their payment provider, or _malware_ on my device.

I won't speculate.

It's easy to _overestimate your own ability_ to avoid scams, so I won't go further than that.

{% sidenote "footnote-2" %}
**In the unlikely event** it's the fault of the payment processor, they'll have to rebrand from [Very Good Security](https://www.verygoodsecurity.com/) to Pretty Good Security.
{% endsidenote %}

### Email aliases everywhere

My approach for email silo'ing is a _unique alias_ for every website. Others use _masked emails,_ which is fine. I just haven't found a practical way of doing that for every site.

Email aliases are _easy to setup_ because you just had a `+` and type anything after the plus. The email is then forwarded to you.

_For example,_ this is my public website email.

```md
hello@hayes.software
```

On Google, I'd give it an alias identifying _where_ this email is used:

```md
hello+google.com@hayes.software
```

This is a _100% valid email._ It acts just like `hello@hayes.software`, it only looks different.

This offers two advantages:

1. If an attacker is _credential stuffing,_ the email won't work on any other website because each website has a different alias.
2. When a company gives away my email, I can _track down who shared it._

{% sidenote "footnote-3" %}
**When a data breach occurs,** attackers will try to use the emails and passwords on other websites. This is called **credential stuffing.**
{% endsidenote %}

I like to take a step further by including a random code like so:

```md
hello+google.com-JGID@hayes.software
```

This is overkill, but it means my email aliases are also not guessable.

_Downsides._ It would be irresponsible of me not to note a few things about aliases:

1. Some sites _do not allow_ aliases due to poor email validation.
2. Some sites will allow it, but _break_ in strange ways.
3. If you forget what email you used for a website, this makes it _very hard to guess!_

{% sidenote "footnote-3" %}
**For brevity,** I need to cut some thoughts, but I also use separate emails with a multi-level security model in mind to limit exposure.
{% endsidenote %}

### No raw text secrets

> .env files everywhere, yet not a secret to tell.

[1Password](https://1password.com) had a few ways to do this—`op run` and later Environments. Today I use [Bitwarden,](https://bitwarden.com) and to my knowledge they don't yet have a similar tool.

Personally, I'm _not a fan_ of 1Password's "Environments." You still expose the same secrets to your entire system, _you're only reducing_ how many are exposed. So, when I built a custom script for Bitwarden, I built it with `op run` in mind.

I have my BitWarden secrets in the format:

```bash
SAMPLE_SECRET="bw://[vault]/[item id]/[property name]
```

This is very similar to 1Password's `op://` format. I just run `bw-run` before any command. Like so:

```bash
bw-run -- npm run dev
```

Only the `npm run dev` process gets access to the env secrets.

_Granted,_ if I download a dependency with malware, this script won't help.
