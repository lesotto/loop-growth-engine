import sys, asyncio, os
sys.path.insert(0, os.path.dirname(__file__))
from generate_audio import generate_audio
text = sys.stdin.read()
audio = asyncio.run(generate_audio(text, voice="charon"))
open(sys.argv[1], "wb").write(audio)
