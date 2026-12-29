/* تطبيق المظهر المحفوظ قبل الرسم حتى لا تومض الصفحة */
(function () {
  try {
    var savedTheme = localStorage.getItem("shwfny_theme");
    if (savedTheme === "dark" || savedTheme === "light") {
      document.documentElement.setAttribute("data-theme", savedTheme);
    }
  } catch (e) { /* التخزين محظور: يبقى مظهر النظام */ }
})();
