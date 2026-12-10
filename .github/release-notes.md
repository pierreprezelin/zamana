# Release notes

How to write the notes of a release. They are shown in the GitHub release, the stores, the site and the app.

## Workflow

1. List the commits since the previous tag: `git log <previous-tag>..HEAD --no-merges --oneline`.
2. Keep only what a user notices. Drop refactors, tests, tooling and internal components.
3. Rewrite each kept change as one user-facing sentence, using the format below.
4. Translate it into French.
5. Save both in `apps/site/src/content/changelog/{en,fr}/<version>.md`, with `version` and `date` in the frontmatter. `date` is the day of the tag, in local time: `git tag -l <tag> --format="%(taggerdate:short)"`.
6. Deploy the site **before** shipping the build: the app fetches the changelog again only when its build changes.
7. Paste the English text in the GitHub release, and each language in the store notes.

## Format

```md
**Note**: Only for important information: migration, data loss, end of support.

### ✨ New

- **Plant sheet**: Added watering history.

### 🔄 Changes

- **Home**: Plants are now sorted by next watering.

### 💅 Improvements

- **Dark mode**: Better contrast on cards.

### 🐛 Fixes

- **Home**: Fixed the greeting not updating when coming back to the app on iOS.

### 🗑️ Removals

- **Settings**: Removed the compact view option.

### 🔧 Under the hood

- **Deps**: Updated Expo SDK.
```

## Rules

1. **Fixed order**: New, Changes, Improvements, Fixes, Removals, Under the hood. Leave out empty sections.
2. **Subject = a screen or a domain of the app**, not a platform. Write `**Home**: … on iOS` instead of `**iOS**: …`. Use `**iOS**` or `**Android**` only for a change to the whole platform.
3. **Reuse subjects**, so the notes read the same from one version to the next:
   `Home`, `Garden`, `Care`, `Encyclopedia`, `Tips`, `Plant sheet`, `Plant form`, `Plant identification`, `Onboarding`, `Settings`, `Notifications`, `Photos`, `Location`, `Theme`, `Dark mode`, `Look and feel`, `Navigation`, `Keyboard`, `Launch`, `iOS`, `Android`, `Website`, `Deps`.
   Add a new subject whenever it names the change better than the existing ones.
4. **One short sentence per line**, from the user's point of view, in English, starting with a verb: "Added …", "Fixed …", "Removed …".
5. **No authors, no links to commits or pull requests.**
6. **Under the hood** stays short: only updates users may care about, such as an SDK upgrade.
7. **Sections are `###` headings**: on the site and in the app, they sit under the heading of their version.
8. **No GitHub alerts** (`> [!NOTE]`): the site and the app don't render them. Write a `**Note**:` paragraph on top instead.

## Commit types

| Commit                           | Section                                               |
| -------------------------------- | ----------------------------------------------------- |
| `feat`                           | New, or Changes when it modifies an existing behavior |
| `style` (visible)                | Improvements                                          |
| `fix`                            | Fixes                                                 |
| `build`, `chore` (dependencies)  | Under the hood                                        |
| `refactor`, `test`, `docs`, `ci` | Left out                                              |

The type is a hint, not a rule: judge each change on what the user sees.

From `v1.0.0` on, commits can carry a scope that narrows down their context: an app (`fix(mobile): …`, `feat(site): …`) or a part of it (`fix(encyclopedia): …`). Use it to pick the subject, not to filter commits out.
