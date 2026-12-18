---
title: Nested shortcodes
---

Prose before the columns.

{{< columns >}}
{{< column width="1" >}}
Left column, with a list:

- one
- two
{{< /column >}}
{{< column width="2" >}}
Right column with a note inside:

{{% note title="Inside" %}}
Nested a level deeper.
{{% /note %}}
{{< /column >}}
{{< /columns >}}

{{% details summary="Outer" open=true %}}
Text of the outer details.

{{% details summary="Inner" %}}
Text of the inner details.
{{% /details %}}
{{% /details %}}

Prose after, which the tests edit too.
