(function () {
        try {
          var k = 'tinkertrack-theme';
          var t = localStorage.getItem(k);
          var m = window.matchMedia('(prefers-color-scheme: dark)').matches;
          var isDark = t ? t === 'dark' || (t === 'system' && m) : m;
          document.documentElement.classList.toggle('dark', isDark);
          document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
        } catch (e) {}
      })();
