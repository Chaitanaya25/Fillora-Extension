/// <reference types="vite/client" />

// @crxjs/vite-plugin: importing a script with `?script` resolves to the
// built asset's extension-relative path (string), for use with
// chrome.scripting.executeScript({ files: [...] }).
declare module "*?script" {
  const path: string;
  export default path;
}
