// Gives the agent a Kernel browser, through the same MCP server ../../../run.ts uses.
// Kernel's own package for this, @onkernel/eve-extension, does not load in Eve 1.20 (version 0.1.4, checked 2026-12-18).
import { defineMcpClientConnection } from 'eve/connections';

export default defineMcpClientConnection({
  url: 'https://mcp.onkernel.com/mcp',
  description: 'Kernel cloud browser. Create a browser, run Playwright code in it, and delete it.',
  auth: {
    principalType: 'app', // everyone who uses this agent shares one Kernel key
    getToken: async () => {
      const token = process.env.KERNEL_API_KEY;
      if (!token) throw new Error('KERNEL_API_KEY is not set');
      return { token };
    },
  },
  // The server offers many more, including ones that create API keys and manage payment cards.
  tools: { allow: ['manage_browsers', 'execute_playwright_code'] },
});
