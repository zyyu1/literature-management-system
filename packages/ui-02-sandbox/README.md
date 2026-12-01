# UI-2 local sync sandbox

**The loopback gateway is a development shim. It supplies a synthetic owner session for the frozen fixtures. Product authentication is outside this sandbox.** All state is in memory. The sandbox uses synthetic credentials and fixtures, serves only local IPv4 loopback, and resets on restart.

Use Node v22.23.5. Run the manual UX-R2 session in ordinary WSL so the browser can open the loopback listeners.

    node packages/ui-02-sandbox/scripts/dev-sandbox.mjs

Add a trailing 3 to open a third device. Open Device A and Device B from the terminal output in separate windows. Press Ctrl+C in the terminal to stop the sandbox. The default engine interval is five seconds. The browser refreshes every two seconds. Use the same paper from both windows throughout each exercise.

## UX-R2 checklist

1. On Device A, select a fixture paper and a field. Press **DEV · Write edit A**. Check **Saved on this device**, then **Synced**, and confirm the same text appears on B.
2. On both devices, press **DEV · Go offline**. On the same field on A and B, use **Write edit A** and **Write edit B** respectively. Bring both online, wait for synchronization, and check that both windows show the conflict badge and banner.
3. On B, open **Review versions**, load the versions, choose a whole version or field choices, then resolve. Check that the selected values converge on both windows.
4. Repeat step 2. Go offline on both devices, open the conflict on each device, and confirm a different resolution on each. Reconnect and verify that the two resolutions can themselves be reviewed and resolved. To exercise stale choices, leave the original dialog open on B while the available heads change on the server, then try the original resolution.
5. On A, go offline, write a change, and confirm it is absent on B. Go back online and confirm it reaches B. Revoke A's sandbox password, check **Sign-in needed**, restore it, and confirm A can sync again.
6. On a synchronized note, go offline on both devices. Delete the note on A and edit it on B. Reconnect and check the deleted version in the conflict dialog. Resolve it, then repeat with **DEV · Make unreadable** on A and an edit on B. Confirm the unreadable version is visible and unavailable as a choice.
7. Repeat the conflict review at desktop and phone widths. Check keyboard navigation, focus when opening and closing the dialog, control labels, text wrapping, and scroll behavior.

The fixture list contains user/fakeLib01/XFAKE001, group/fakeLib02/XFAKE001 and user/fakeLib01/XFAKE002. The transport requires the exact sandbox WebDAV URL on 127.0.0.1. The WebDAV frontend rejects and counts DELETE. Synthetic credentials are generated on startup and are kept in memory.

All automated verification runs in the certified WSL offline wrapper. It includes U2-01 through U2-05, the startup and SIGINT check, scope and import auditing, mutations, and the upstream suites. The browser checklist above is the manual UX-R2 gate in ordinary WSL.

## 语言切换

首次打开默认中文。头部的语言选择可切换中文和 English，冲突对话框打开时也会立即更新语言并保留已有选择。仅语言偏好保存在 localStorage 的 lms.ui.lang 中，存储不可用时使用中文。

## Windows checkout

在专用的干净 checkout 中使用 LF 行尾。先用 git status 确认需要保留的修改已经提交，再执行下面的重新检出命令。

    git config core.autocrlf false
    git restore --source=HEAD --worktree -- docs/handoffs/WP-01/fixtures/wp01.v1.json docs/handoffs/WP-02/fixtures/wp02.v1.json

然后在普通 WSL 中运行手动沙盒命令。浏览器测试仍按 UX-R3 检查中文默认值、切换、重新加载后的记忆、打开中的冲突对话框，以及手机和桌面宽度。
