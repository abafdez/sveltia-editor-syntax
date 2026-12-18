---
title: Shortcodes of every shape
cover: /images/cover.svg
version: v2
---

An opening paragraph that the tests edit, with a [link](https://gohugo.io/).

{{% note title="Heads up" %}}
A note written with `%`, so **Markdown** works inside.

A second paragraph of the note.
{{% /note %}}

{{< figure src="/images/cover.svg" alt="A cover" caption="Shown \"as is\"" width=160 >}}

Inline in a sentence: the version is {{< param "version" >}}, from the front matter.

A link to another page, [the guide]({{< ref "posts/guide.md" >}}), and an image from a front matter value:

![The cover]({{< param "cover" >}})

Escaped, so Hugo prints it as written: {{</* param "version" */>}}

A closing paragraph, left alone by every edit.
