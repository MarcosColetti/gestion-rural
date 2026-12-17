import {
  Annotation,
  StateGraph,
  START,
  END,
  MemorySaver,
} from "@langchain/langgraph/web";
import { validate, type Row } from "./model";
const State = Annotation.Root({
  drafts: Annotation<Row[]>(),
  before: Annotation<Row[]>(),
  chosen: Annotation<string[]>(),
  result: Annotation<Row[]>(),
});
export async function startReview(proposals: Row[], before: Row[]) {
  const graph = new StateGraph(State)
    .addNode("extraer", () => ({ drafts: proposals }))
    .addNode("revision", ({ drafts }) => ({ drafts }))
    .addNode("control", ({ before, drafts, chosen }) => ({
      result: validate(
        before,
        drafts.filter((d) => chosen.includes(d.id)),
      ),
    }))
    .addEdge(START, "extraer")
    .addEdge("extraer", "revision")
    .addEdge("revision", "control")
    .addEdge("control", END)
    .compile({
      checkpointer: new MemorySaver(),
      interruptBefore: ["revision"],
    });
  const config = { configurable: { thread_id: crypto.randomUUID() } };
  const first = await graph.invoke({ before }, config);
  return {
    original: first.drafts,
    resume: async (drafts: Row[], chosen: string[]) => {
      await graph.updateState(config, { drafts, chosen }, "revision");
      const result = await graph.invoke(null, config);
      return result.result as Row[];
    },
  };
}
