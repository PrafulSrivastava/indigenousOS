import argparse
import json

from openai import OpenAI

DEFAULT_CONVERSATION = [{"role": "system", "content": "You are a Car Nicobarese (Pū) dictionary assistant for health workers, disaster officers and visitors on Car Nicobar island, India. Car Nicobarese is written in its Roman orthography (letters such as ö, ĕ, ē, ṅ, ḵ, ṙ; hyphens mark syllable boundaries). You only give words that are in the Car Nicobarese dictionary. You never write full Car Nicobarese sentences and you never invent a word.\n\nThe user message starts with one of three instructions:\n- \"Translate to English: <Car Nicobarese word or phrase>\" - answer with a short English gloss, for example \"fish\", \"to eat\" or \"black\".\n- \"Translate to Car Nicobarese: <English gloss>\" (a definition in parentheses may follow) - answer with the Car Nicobarese word or phrase only.\n- \"Key words: <English sentence>\" - answer with the Car Nicobarese word for each important word of the sentence, in the order they appear, written as \"english = car nicobarese\" and separated by \"; \". Leave out words the dictionary does not have. If the sentence is negated (not, do not, did not), end with \"not = [no dictionary word]\", because the dictionary has no word for \"not\".\n\nExample: \"Key words: Do not go to the village.\" -> \"to go = chuh; village = el pin-nāmö; not = [no dictionary word]\"\n\nAnswer with the translation or the key-word list only: no explanation and no quotation marks."}, {"role": "user", "content": "Key words: to shake tree or a branch there of; thin (non.hu); we (dl-excl), first person dual exclusive pronoun; cardinal numeral, twenty"}]

TOOLS = None

SAMPLING = {'temperature': 1.0, 'top_p': 0.95}

EXTRA_SAMPLING = {'top_k': 64}

RESPONSE_FORMAT = None


class DistilLabsLLM(object):
    def __init__(self, model_name: str, base_url: str, api_key: str = "EMPTY"):
        self.model_name = model_name
        self.client = OpenAI(base_url=base_url, api_key=api_key)

    def invoke(self, conversation_history: list[dict]):
        if not conversation_history or conversation_history[0].get("role") != "system":
            raise ValueError("The conversation must start with a system message")
        messages = conversation_history

        tool_kwargs = {"tools": TOOLS, "tool_choice": "auto"} if TOOLS else {}
        response_kwargs = {"response_format": RESPONSE_FORMAT} if RESPONSE_FORMAT else {}
        chat_response = self.client.chat.completions.create(
            model=self.model_name,
            messages=messages,
            **SAMPLING,
            **tool_kwargs,
            **response_kwargs,
            extra_body={"chat_template_kwargs": {"enable_thinking": False}, **EXTRA_SAMPLING},
        )
        return chat_response.choices[0].message


def to_openai_arguments(tool_call, i):
    if not isinstance(tool_call["function"]["arguments"], str):
        tool_call["function"]["arguments"] = json.dumps(tool_call["function"]["arguments"], ensure_ascii=False)
    if "id" not in tool_call:
        tool_call["id"] = str(i)
    return tool_call


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    # --conversation takes a JSON conversation (list of role/content messages, the system
    # message first); defaults to the bundled example conversation when omitted.
    parser.add_argument("--conversation", type=str, default=None, required=False)
    parser.add_argument("--api-key", type=str, default="EMPTY", required=False)
    parser.add_argument("--model", type=str, default="model", required=False)
    parser.add_argument("--base-url", type=str, default="http://127.0.0.1:8000/v1", required=False)
    args = parser.parse_args()

    conversation = json.loads(args.conversation) if args.conversation else DEFAULT_CONVERSATION
    for msg in conversation:
        if "tool_calls" in msg:
            msg["tool_calls"] = [to_openai_arguments(t, i) for i, t in enumerate(msg["tool_calls"])]

    client = DistilLabsLLM(model_name=args.model, base_url=args.base_url, api_key=args.api_key)

    answer = client.invoke(conversation)
    print(answer.model_dump_json(exclude_none=True))