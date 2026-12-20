Prince.trackBoxes = true;

document.addEventListener("DOMContentLoaded", function () {
  var style = document.createElement("style");
  style.textContent = "html, body { background: transparent; }" +
    "@page { background-image: linear-gradient(#dadfe9, #dadfe9);" +
    " background-repeat: no-repeat; background-position: 10mm 0;" +
    " background-size: 2px 287mm; }";
  if (document.querySelector("h1")) {
    style.textContent += "@page:first { background-position: 10mm calc(10mm + 22px); background-size: 2px 297mm; }";
  }
  document.head.appendChild(style);
  var sections = [];
  var previousHeading = false;
  var children = document.querySelectorAll("body > *");
  var section;
  for (var index = 0; index < children.length; index++) {
    var child = children[index];
    var heading = /^h[1-6]$/i.test(child.tagName);
    if (!section || (heading && !previousHeading)) {
      section = document.createElement("section");
      document.body.appendChild(section);
      sections.push(section);
    }
    section.appendChild(child);
    previousHeading = heading;
  }

  Prince.registerPostLayoutFunc(function () {
    for (var index = 0; index < sections.length; index++) {
      var section = sections[index];
      if (section.getPrinceBoxes().length !== 1) {
        console.log("Section does not fit on one page: " + section.firstChild.textContent);
        return;
      }
    }
    console.log("Sections fit");
  });
});