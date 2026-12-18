import { defineAgent } from 'eve';
import { anthropic } from 'eve/models/anthropic';

export default defineAgent({
  model: anthropic('claude-opus-5-5'), // reads ANTHROPIC_API_KEY
});
