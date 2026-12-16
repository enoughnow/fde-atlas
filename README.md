# FDE Atlas

**A bilingual, offline field guide for forward deployed engineers.** Follow a customer problem from the first ambiguous report to a handover another engineer can verify.

[Try the guide](https://enoughnow.github.io/fde-atlas/) · [Download the offline HTML](https://github.com/enoughnow/fde-atlas/releases/latest/download/fde-atlas.html) · [中文说明](README.zh-CN.md) · [Release notes](https://github.com/enoughnow/fde-atlas/releases)

[![FDE Atlas with seven connected learning tracks and the ticket reconciliation case](docs/images/overview.png)](https://enoughnow.github.io/fde-atlas/)

## Can you account for 124 submissions and 110 tickets?

A support team suspects ticket loss. You have a CSV of attempts, application IDs, validation outcomes and ticket IDs. How many applications actually need investigating?

1. [Start the case](https://enoughnow.github.io/fde-atlas/#forward-deployed-engineer/brief) and download the fictional intake log.
2. Check your answer in the browser. Save your hypothesis in **My notes**.
3. Follow the [reconciliation lesson](https://enoughnow.github.io/fde-atlas/#forward-deployed-engineer/join), then [design the retry behavior](https://enoughnow.github.io/fde-atlas/#forward-deployed-engineer/retry).
4. [Prepare the handover](https://enoughnow.github.io/fde-atlas/#forward-deployed-engineer/handover). Can the next shift explain the discrepancy without your help?

All **473 bilingual lessons** ship in one HTML file. The field guide has 23 case lessons, with 450 more across **74 connected technical paths**. Switch between English, Chinese and side-by-side text. Search both languages with **Ctrl / ⌘ + K**.

## Find the next subject

Open the [bilingual roadmap index](https://enoughnow.github.io/fde-atlas/?view=roadmaps). Filter **102 references** by role, skill, beginner track or best practice. Select **Local path** for an included lesson, or **roadmap.sh** to open the original website in a new tab. The directory and the 473 lessons work without a connection. External sites require internet access.

The [index](references.json) contains names and links. This independent guide has no affiliation with roadmap.sh. The linked works belong to their respective authors.

## Pick a path

| If you want to… | Open |
| --- | --- |
| Reconcile a small dataset | [Data analysis with Python](https://enoughnow.github.io/fde-atlas/#python-data-analysis) · [SQL](https://enoughnow.github.io/fde-atlas/#sql) |
| Connect a customer system | [API design](https://enoughnow.github.io/fde-atlas/#api-design) · [Backend](https://enoughnow.github.io/fde-atlas/#backend) |
| Build an operator interface | [Design systems](https://enoughnow.github.io/fde-atlas/#design-system) · [React](https://enoughnow.github.io/fde-atlas/#react) |
| Evaluate an AI feature | [AI engineering](https://enoughnow.github.io/fde-atlas/#ai-engineer) · [AI agents](https://enoughnow.github.io/fde-atlas/#ai-agents) |
| Prepare a rollout | [Docker](https://enoughnow.github.io/fde-atlas/#docker) · [Kubernetes](https://enoughnow.github.io/fde-atlas/#kubernetes) |
| Test an implementation | [Python](https://enoughnow.github.io/fde-atlas/#python) · [Data structures](https://enoughnow.github.io/fde-atlas/#datastructures-and-algorithms) |
| Pass ownership to the next shift | [Technical writing](https://enoughnow.github.io/fde-atlas/#technical-writer) · [Git](https://enoughnow.github.io/fde-atlas/#git-github) |

<details>
<summary>Inside the bilingual reader</summary>

![English and Chinese explanations of the same Python exercise](docs/images/bilingual.png)

</details>

## Take it offline

Download [fde-atlas.html](https://github.com/enoughnow/fde-atlas/releases/latest/download/fde-atlas.html) and open it in a modern browser. The file includes the lessons, search, exercises and sample generators. Some optional coding exercises need the tools they teach.

Progress, pins and notes are saved in your browser. Use **Backup & restore** to move between the website and the downloaded file, switch browsers, or move the file. Backups include plain-text notes. You can also export your notes to Markdown. Keep real customer data out of your exercises.

## Verify the build

Python 3.10+ and its standard library are sufficient. Run from the repository root.

```sh
python build.py --check
python -m unittest discover -s tests
```

[`field-guide.json`](field-guide.json) defines the case. [`content/`](content/) contains one bilingual file per path. [`connections.json`](connections.json) connects related topics. The [browser application](app/) is bundled into [`docs/index.html`](docs/index.html) by `python build.py`.

If your browser runs out of storage, the guide keeps unsaved changes in the current tab and retries when possible. Export a backup before closing that tab.

## Feedback and reuse

[Report a broken step or a translation issue](https://github.com/enoughnow/fde-atlas/issues/new/choose). Please include the path and lesson title. If the guide helped you solve a problem, a star helps other engineers find it.

The app and original lessons are available for **unmodified reuse** under the [project license](LICENSE). Please keep attribution and the notice. Changes require separate permission. The guide is independent and uses fictional examples.
