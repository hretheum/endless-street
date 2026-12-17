import { buildSync } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const read = (file) => readFileSync(file, "utf8");
const { outputFiles } = buildSync({
  entryPoints: ["street.ts"],
  bundle: true,
  minify: true,
  write: false,
  legalComments: "none",
  target: "es2022",
});
const code = outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const script =
  "<script>/*\n" +
  read("node_modules/three/LICENSE") +
  "*/\n" +
  code +
  "</script>";
writeFileSync(
  "Endless-Street.html",
  read("player.html").replace("<!-- bundle -->", () => script),
);
