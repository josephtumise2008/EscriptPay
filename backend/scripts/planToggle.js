// Turn plans off (hidden, can't be bought) or back on, by network and name.
//   npm run plans:toggle -- --network Glo --match "Direct Data" --db atlas          list only
//   npm run plans:toggle -- --network Glo --match "Direct Data" --off --db atlas    turn off (asks YES)
//   npm run plans:toggle -- --network Glo --match "Direct Data" --on --db atlas     turn back on
// Never deletes anything.
const { option, flag, ask } = require("./lib/privateEnv");
const { connect } = require("./lib/db");

const run = async () => {
  const network = (option("network") || "").trim();
  const match = (option("match") || "").trim();
  if (!network || !match) throw new Error('Give --network (e.g. Glo) and --match (e.g. "Direct Data").');
  const action = flag("off") ? "off" : flag("on") ? "on" : "list";
  const mongoose = await connect(option("db"));
  const Plan = require("../src/models/Plan");
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const plans = await Plan.find({ network: new RegExp(`^${escape(network)}$`, "i"), name: new RegExp(escape(match), "i") }).sort({ price: 1 });
  console.log(`\n${plans.length} ${network} plan(s) matching "${match}" in "${mongoose.connection.name}":`);
  for (const p of plans) console.log(`  ${p.active === false ? "OFF" : "on "}  ₦${p.price}  ${p.name}`);
  if (action !== "list" && plans.length) {
    const active = action === "on";
    if ((await ask(`\nTurn these ${plans.length} plan(s) ${action.toUpperCase()}? Type YES: `)).trim() === "YES") {
      const r = await Plan.updateMany({ _id: { $in: plans.map((p) => p._id) } }, { $set: { active } });
      console.log(`Done. ${r.modifiedCount} plan(s) turned ${action}. Buy Data updates within about 2 minutes.`);
    } else {
      console.log("Nothing changed.");
    }
  }
  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error(`\nStopped: ${error.message}\n`);
  try {
    await require("mongoose").disconnect();
  } catch {}
  process.exit(1);
});
