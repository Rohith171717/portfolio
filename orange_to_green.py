import os

# 1. Update style.css
css_path = r"f:/Projects/Portfolio/style.css"
with open(css_path, "r", encoding="utf-8") as f:
    css = f.read()

css = css.replace("--primary: #FF7043;", "--primary: #4CAF50;")
css = css.replace("--primary-light: #FFAB91;", "--primary-light: #81C784;")
css = css.replace("--primary-dark: #E64A19;", "--primary-dark: #2E7D32;")
css = css.replace("--glow: rgba(255, 112, 67, 0.28);", "--glow: rgba(76, 175, 80, 0.28);")

css = css.replace("--neon:      #FF7043;", "--neon:      #4CAF50;")
css = css.replace("--neon-2:    #FFAB91;", "--neon-2:    #81C784;")
css = css.replace("--neon-soft: rgba(255,112,67,0.5);", "--neon-soft: rgba(76,175,80,0.5);")
css = css.replace("--neon-dim:  rgba(255,112,67,0.2);", "--neon-dim:  rgba(76,175,80,0.2);")
css = css.replace("--neon-grad: rgba(255,112,67,0.28);", "--neon-grad: rgba(76,175,80,0.28);")

css = css.replace("background: linear-gradient(180deg, #FFFFFF 0%, #FFCCBC 100%);", "background: linear-gradient(180deg, #FFFFFF 0%, #C8E6C9 100%);")
css = css.replace("text-shadow: 0 2px 30px rgba(255, 112, 67, 0.15);", "text-shadow: 0 2px 30px rgba(76, 175, 80, 0.15);")
css = css.replace("background: linear-gradient(135deg, rgba(255,112,67,0.1), rgba(251,191,36,0.06));", "background: linear-gradient(135deg, rgba(76,175,80,0.1), rgba(251,191,36,0.06));")
css = css.replace("border: 1px solid rgba(255, 112, 67, 0.2);", "border: 1px solid rgba(76, 175, 80, 0.2);")

with open(css_path, "w", encoding="utf-8") as f:
    f.write(css)


# 2. Update Environment.js
env_path = r"f:/Projects/Portfolio/src/Environment.js"
with open(env_path, "r", encoding="utf-8") as f:
    env = f.read()

env = env.replace("0xFF7043", "0x4CAF50")
env = env.replace("'#FF7043'", "'#4CAF50'")
env = env.replace("rgba(20, 10, 8, 0.9)", "rgba(6, 15, 8, 0.9)")

with open(env_path, "w", encoding="utf-8") as f:
    f.write(env)

print("Green theme appplied.")
