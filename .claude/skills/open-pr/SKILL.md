---
name: open-pr
description: "Push the current branch and open or update its pull request into a target branch. Runs guard checks, drafts the title and body, shows a preview, and asks first unless given auto. Use when the user runs /open-pr <target-branch> or asks to open or update a pull request for this branch."
argument-hint: "<target-branch> [auto]"
model: haiku
---

# Open or update a pull request

Arguments: **$ARGUMENTS**

## Parse the arguments

Split the arguments on spaces. If the last word is `auto`, turn on auto mode and drop that word. The first remaining word is the target branch. If more than one word is left, stop: "Usage: /open-pr <target-branch> [auto]." If the target starts with `-`, stop: "Target must be a branch name."

## Rules for every step

- Change nothing in the repo or on the remote until Step 4. The only file written before then is the temp body file in Step 2, which lives outside the repo.
- Never use `--force`, `-f` or `--force-with-lease`.
- Never commit, merge, or edit a file in the repo.
- Never add a "Generated with Claude Code" footer or any attribution line to the PR body.
- Each Bash call starts a fresh shell, so copy the temp file path into later commands as literal text.

## Step 1: guard checks

Run these in order. At the first one that fails, print its one-line reason and stop. Do nothing else.

1. Run `gh auth status`. If it fails, stop with: `gh isn't logged in. Run gh auth login.`
2. Run `git status --porcelain`. Ignore these lines, whether modified or untracked:
   - exactly `?? CLAUDE.local.md`, the personal file;
   - any path that is `docs/activities-outputs/usage.md`, or starts with `docs/activities-outputs/session-logs/`. The Stop hook rewrites these after every turn, so they are never clean in a live session. They get committed with the next real commit.

   If any other line is left, stop with: `There are uncommitted changes. Commit or stash them first.` Every other change, including other untracked files, still stops the skill.
3. Run `git branch --show-current`. If the output is empty, stop with: `HEAD is detached. Check out your feature branch first.` If it equals the target or `main`, stop with: `This branch is <name>. Open the PR from a feature branch, not from <target> or main.`
4. Get the target. If none was given: in auto mode, stop with: `No target branch given. Usage: /open-pr <target-branch> [auto].` Otherwise ask: `Which branch should the PR target? (for example week-3)`, and wait for the answer. Then run `git fetch origin <target>`. If the fetch fails, or `git log --oneline -1 origin/<target>` fails, stop with: `origin/<target> doesn't exist. Check the branch name.`
5. Run `git log --oneline origin/<target>..HEAD`. If it prints nothing, stop with: `No new commits to open a PR with.`

## Step 2: draft

Collect the data:
- `git log --format=%s origin/<target>..HEAD` for the commit subjects.
- `git log --oneline origin/<target>..HEAD` for the commit list.
- `git diff --stat origin/<target>...HEAD` for the file stats.

**Title.** Check every subject. If all of them start with `F<N>.T<k>:` or `F<N>:` and share the same `<N>`, the title is `F<N>: <feature name>`. To get the feature name, find `docs/plans/F<N>-*.md` and read its first line, `# F<N> — <name> · Plan`. Take `<name>`. For example, `# F3 — People · Plan` gives `F3: People`.
- If the commit subjects are mixed, or the plan file is missing or its heading doesn't match, ask: `What should the PR title be?` and wait for the answer. In auto mode, stop with: `Can't pick a PR title in auto mode. Run /open-pr <target> without auto to choose one.`

**Body.** Use this shape:

```
<2 or 3 plain sentences saying what this branch adds>

### Commits

- <each line of the git log --oneline output, verbatim>

### Files changed

<the last line of git diff --stat output, verbatim>
```

- Write the summary from the commit subjects and the diff stat. Use plain words. Claim only what the commits or the stat show.
- If the diff stat is empty, write `No file changes.` in place of the last line.
- Do not add a footer.

Write the body to a temp file outside the repo, with Bash:

```
BODY=$(mktemp) && cat > "$BODY" <<'EOF'
<the body>
EOF
echo "$BODY"
```

Keep the printed path. Use that literal path in the later steps.

## Step 3: preview and confirm

1. Look up any existing PR for this branch (read-only): `gh pr view --json number,url,state,baseRefName`. Decide the action:
   - No PR found (the command fails): **create**.
   - State `OPEN` and `baseRefName` equals the target: **update** PR #n.
   - State `OPEN` and `baseRefName` differs from the target: stop with: `PR #<n> is open into <base>, not <target>. Close it or retarget it on GitHub first.`
   - State `CLOSED` or `MERGED`: **create**.
2. Show the preview:

```
Base:   <target>
Head:   <branch>
Title:  <title>
Action: create a new PR | update PR #<n>

<the full body>
```

3. Ask: `Push <branch> and open this PR into <target>? (yes/no)`. For an update, ask instead: `Push <branch> and update PR #<n> into <target>? (yes/no)`.
   - Only `yes` (any case, surrounding spaces ignored) continues. Anything else stops with: `Stopped. Nothing was pushed.` Delete the temp file with `rm -f "<path>"`.
   - In auto mode, print the same preview and skip the question.

## Step 4: act

1. Run `git push -u origin HEAD`. The permission prompt asks for approval. If the push fails, stop and show the error. Never add `--force`.
2. Run the action:
   - Update: `gh pr edit <n> --title "<title>" --body-file "<path>"`. Then say: `Updated PR #<n>.`
   - Create: `gh pr create --base <target> --head <branch> --title "<title>" --body-file "<path>"`.
3. Delete the temp file: `rm -f "<path>"`.
4. Print the PR URL. For an update, use the URL from Step 3. Then print this line exactly:

   The tests job runs on every push. The AI review runs on open or reopen. To re-review after a fix, close and reopen the PR.
