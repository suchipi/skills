// Used by 02-drive-with-suchibot. Clicks into a terminal at ~(350,250) on a
// 1024x768 display and runs `echo SKILLTEST_DRIVE_OK`, so the marker string
// appears on screen for visual verification.
const { Mouse, Keyboard, Key, sleep } = require("suchibot");

Mouse.moveTo(350, 250);
sleep.sync(200);
Mouse.click();
sleep.sync(200);
// We don't pass "_" to Keyboard.type because it types "_" as "-" (see SKILL.md).
Keyboard.type("echo SKILLTEST");
Keyboard.hold(Key.LEFT_SHIFT); Keyboard.tap(Key.MINUS); Keyboard.release(Key.LEFT_SHIFT);
Keyboard.type("DRIVE");
Keyboard.hold(Key.LEFT_SHIFT); Keyboard.tap(Key.MINUS); Keyboard.release(Key.LEFT_SHIFT);
Keyboard.type("OK");
sleep.sync(200);
Keyboard.tap(Key.ENTER);
sleep.sync(300);
