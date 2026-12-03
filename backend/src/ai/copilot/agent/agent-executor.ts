import { AgentStep, ChatActionItem, SuggestedListingCard } from '../../dto/copilot-chat.dto';
import { AgentPlan } from './rule-planner';
import { AGENT_TOOLS, AgentHost, AgentMemory } from './tools';

/** Giới hạn số bước của một yêu cầu, chặn vòng lặp và chi phí khi kế hoạch đến từ mô hình AI. */
export const MAX_AGENT_STEPS = 5;

export interface AgentRun {
  message: string;
  suggestedListings: SuggestedListingCard[];
  actions: ChatActionItem[];
  quickReplies: string[];
  trace: AgentStep[];
  memory: AgentMemory;
}

/**
 * Thực thi kế hoạch nhiều bước: chạy tuần tự từng công cụ, kết quả bước trước là đầu vào bước sau (qua bộ nhớ
 * làm việc chung). Tham số mỗi bước được kiểm tra lại theo danh mục công cụ, dù kế hoạch đến từ bộ luật hay AI.
 * Một bước thất bại hoặc báo dừng thì các bước sau được đánh dấu "bỏ qua" và trợ lý nói rõ dừng ở đâu,
 * không tiếp tục trên dữ liệu không có.
 */
export async function runAgentPlan(plan: AgentPlan, host: AgentHost): Promise<AgentRun> {
  const steps = plan.steps.slice(0, MAX_AGENT_STEPS);
  const memory: AgentMemory = {
    plannedTools: steps.map((call) => call.tool),
    pool: [],
    focus: [],
    compared: false,
    market: new Map(),
    actions: [],
    quickReplies: [],
  };
  const trace: AgentStep[] = [];
  const blocks: string[] = [];
  let halted = false;

  for (const [position, call] of steps.entries()) {
    const tool = AGENT_TOOLS[call.tool];
    const step: AgentStep = {
      step: position + 1,
      tool: call.tool,
      label: tool?.label ?? call.tool,
      icon: tool?.icon ?? 'sparkles',
      args: '',
      status: 'skipped',
      summary: '',
    };
    trace.push(step);
    if (halted) {
      step.summary = 'Bỏ qua vì bước trước chưa thực hiện được';
      continue;
    }
    const args = tool?.parse(call.args);
    if (!tool || !args) {
      step.status = 'error';
      step.summary = 'Tham số của bước này không hợp lệ nên trợ lý không thực hiện';
      halted = true;
      continue;
    }
    try {
      const result = await tool.execute(args, { host, memory });
      step.args = tool.describe(args, memory);
      step.status = result.status;
      step.summary = result.summary;
      if (result.block) blocks.push(result.block);
      if (result.halt) halted = true;
    } catch {
      step.status = 'error';
      step.summary = 'Có lỗi khi thực hiện bước này';
      halted = true;
    }
  }

  const done = trace.filter((step) => step.status === 'ok' || step.status === 'warning').length;
  const header = `Mình đã tự thực hiện **${done}/${trace.length} bước** cho yêu cầu của bạn:`;
  return {
    message: [header, ...blocks].join('\n\n'),
    suggestedListings: memory.focus.map((room) => host.toCard(room.item)),
    actions: memory.actions,
    quickReplies: [...new Set(memory.quickReplies)].slice(0, 4),
    trace,
    memory,
  };
}
