// التنبيهات والمتابعة: قايمة محفوظة في ملف، بتتفحص كل ثانية.
//   تنبيه  { id, kind: 'remind', text, at, repeat }     at بالملّي ثانية، repeat بالدقايق (0 = مرة واحدة)
//   متابعة { id, kind: 'watch', text, command, every }  أمر PowerShell بيتشغّل كل every ثانية؛ لما يخرج بكود 0 يبقى اللي مستنيينه حصل
// fire(task, detail) بتتنده لما وقت التنبيه ييجي أو المتابعة تتحقق (detail = أول سطر طبعه الأمر).
const fs = require('fs');
const { execFile } = require('child_process');

function start(file, fire) {
  let tasks = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  const save = () => fs.writeFileSync(file, JSON.stringify(tasks));
  const remove = (task) => { tasks = tasks.filter((t) => t !== task); save(); };
  const checking = new Set(); // متابعات أمرها شغال دلوقتي
  const nextCheck = new Map(); // id → إمتى الفحص اللي جاي

  function check(task) {
    checking.add(task.id);
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', task.command], { windowsHide: true, timeout: 20000 }, (error, stdout) => {
      checking.delete(task.id);
      if (error || !tasks.includes(task)) return; // لسه ماحصلش (كود غير 0)، أو اتلغت واحنا بنفحص
      remove(task);
      fire(task, stdout.trim().split(/\r?\n/)[0].slice(0, 200));
    });
  }

  const timer = setInterval(() => {
    const now = Date.now();
    for (const task of [...tasks]) {
      if (task.kind === 'watch') {
        if (checking.has(task.id) || now < (nextCheck.get(task.id) || 0)) continue;
        nextCheck.set(task.id, now + task.every * 1000);
        check(task);
      } else if (task.at <= now) {
        if (task.repeat) {
          while (task.at <= now) task.at += task.repeat * 60000;
          save();
        } else {
          remove(task);
        }
        fire(task, '');
      }
    }
  }, 1000);

  return {
    list: () => tasks,
    add(task) {
      const added = { id: tasks.reduce((max, t) => Math.max(max, t.id), 0) + 1, ...task };
      tasks.push(added);
      save();
      return added;
    },
    cancel(id) {
      const task = tasks.find((t) => t.id === id);
      if (task) remove(task);
      return task;
    },
    stop: () => clearInterval(timer),
  };
}

module.exports = { start };
