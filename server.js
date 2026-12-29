const express = require("express");
const path = require("node:path");

const app = express();
require("./accounts")(app);

app.get(["/", "/color-bet"], (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});
app.get("/prize-wheel.js", (_req,res) => res.sendFile(path.join(__dirname,"prize-wheel.js")));
app.get("/bridge.js", (_req,res) => res.sendFile(path.join(__dirname,"bridge.js")));
app.get("/health", (_req, res) => res.json({ status: "ok" }));

const port = process.env.PORT || 8080;
app.listen(port, "0.0.0.0", () => console.log("Casino listening on port", port));
