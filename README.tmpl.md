<div align="center">

<img src="profile/banner.svg" alt="{{name}} - {{role}}" width="100%" />

<a href="https://github.com/{{handle}}">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=500&size=20&duration=3000&pause=1000&color=38BDF8&center=true&vCenter=true&width=640&lines={{typingLines}}" alt="Typing tagline" />
</a>

<p>
  <a href="{{links.portfolio}}"><img src="https://img.shields.io/badge/Portfolio-0F172A?style=for-the-badge&logo=firebase&logoColor=38BDF8" alt="Portfolio" /></a>
  <a href="{{links.linkedin}}"><img src="https://img.shields.io/badge/LinkedIn-0F172A?style=for-the-badge&logo=linkedin&logoColor=38BDF8" alt="LinkedIn" /></a>
  <a href="{{links.leetcode}}"><img src="https://img.shields.io/badge/LeetCode-0F172A?style=for-the-badge&logo=leetcode&logoColor=38BDF8" alt="LeetCode" /></a>
</p>

</div>

## 👋 About

{{bio}}

📍 {{location}}

{{#now}}
- {{{.}}}
{{/now}}

## 🛠️ Toolkit

{{#stack}}
**{{group}}**<br/>
<img src="https://skillicons.dev/icons?i={{iconsCsv}}&theme=dark" alt="{{group}} icons" />

{{/stack}}

## 🤖 {{ai.title}}

{{ai.intro}}

{{#ai.items}}
- {{{.}}}
{{/ai.items}}

## 🚀 Featured work

| Project | What it is | Tech |
| --- | --- | --- |
{{#projects}}
| **{{name}}** | {{blurb}} | {{tagsText}} |
{{/projects}}

{{#hasFeaturedRepos}}
### Open source

| Repo | Description | Language | ⭐ |
| --- | --- | --- | --- |
{{#featuredRepos}}
| [{{name}}]({{url}}) | {{description}} | {{language}} | {{stars}} |
{{/featuredRepos}}

{{/hasFeaturedRepos}}
## 🧭 Career

<div align="center">

<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/timeline-dark.svg?v={{ver.timeline-dark}}" />
  <source media="(prefers-color-scheme: light)" srcset="profile/timeline-light.svg?v={{ver.timeline-light}}" />
  <img alt="Career timeline from March 2018 to today with role changes and awards" src="profile/timeline-dark.svg?v={{ver.timeline-dark}}" />
</picture>
</p>

</div>

## 📊 Activity

<div align="center">

<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/frame-snake-dark.svg?v={{ver.frame-snake-dark}}" />
  <source media="(prefers-color-scheme: light)" srcset="profile/frame-snake-light.svg?v={{ver.frame-snake-light}}" />
  <img alt="Contribution snake" src="profile/frame-snake-dark.svg?v={{ver.frame-snake-dark}}" />
</picture>
</p>

<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/frame-isocalendar-dark.svg?v={{ver.frame-isocalendar-dark}}" />
  <source media="(prefers-color-scheme: light)" srcset="profile/frame-isocalendar-light.svg?v={{ver.frame-isocalendar-light}}" />
  <img alt="3D contribution calendar" src="profile/frame-isocalendar-dark.svg?v={{ver.frame-isocalendar-dark}}" />
</picture>
</p>

<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/city-dark.svg?v={{ver.city-dark}}" />
  <source media="(prefers-color-scheme: light)" srcset="profile/city-light.svg?v={{ver.city-light}}" />
  <img alt="{{cityAlt}}" src="profile/city-dark.svg?v={{ver.city-dark}}" />
</picture>
</p>

<p align="center">
<a href="{{links.leetcode}}">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/leetcode-dark.svg?v={{lcVersion.dark}}" />
  <source media="(prefers-color-scheme: light)" srcset="profile/leetcode-light.svg?v={{lcVersion.light}}" />
  <img alt="LeetCode stats: {{leetcode.total}} solved. {{mascotAlt}}" src="profile/leetcode-dark.svg?v={{lcVersion.dark}}" />
</picture>
</a>
</p>

</div>

---

<div align="center">

This <i>README</i> file is generated <b>every day</b>!<br/>
Last refresh: {{refreshDate}}

<p>
  <a href="https://github.com/{{handle}}/{{handle}}/actions/workflows/update-readme.yml"><img src="https://github.com/{{handle}}/{{handle}}/actions/workflows/update-readme.yml/badge.svg?branch=main" alt="Update README build status" height="20" align="absmiddle" /></a>
  <a href="https://github.com/{{handle}}/{{handle}}/stargazers"><img src="https://img.shields.io/github/stars/{{handle}}/{{handle}}?style=flat&logo=github" alt="Stars" height="20" align="absmiddle" /></a>
  <a href="https://github.com/{{handle}}/{{handle}}/forks"><img src="https://img.shields.io/github/forks/{{handle}}/{{handle}}?style=flat&logo=github" alt="Forks" height="20" align="absmiddle" /></a>
  <a href="https://github.com/{{handle}}"><img src="https://badges.frapsoft.com/os/v2/open-source.svg?v=103" alt="Open Source Love" height="20" align="absmiddle" /></a>
  <img src="https://api.visitorbadge.io/api/visitors?path={{handle}}%2F{{handle}}&label=VISITORS&countColor=%23263759" alt="Visitors" height="20" align="absmiddle" />
</p>

</div>
