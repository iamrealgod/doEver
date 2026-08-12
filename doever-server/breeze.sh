#!/usr/bin/env bash
# Linux x86_64, run as the unprivileged service user.
set -euo pipefail
umask 077
script_dir=$(cd "$(dirname "$0")" && pwd)
home=${BREEZE_HOME:-"$HOME/.doever/breeze"}
voices=${TTS_VOICE_DIR:-"$HOME/.doever/voices"}
url=${TTS_URL:-http://127.0.0.1:8137}
model=breeze-tts-2-q8_0.gguf
revision=155e60818433ea6322367aff8f8436ba790f6fbe
weights=e4fae6493ffb8bbeacc402d1b36f18dfa18fc8d5
digest=a02bcc4b69b0601032727f8040c4942149b1b73aa0f69022fe5aaa6a8f0ef879
reference='你好，欢迎来到今天的学习时间。让我们一起梳理思路，找到问题的答案。'

install_cpu() {
    [[ $(uname -sm) == "Linux x86_64" ]] && grep -qw avx2 /proc/cpuinfo || {
        echo "此脚本仅支持带 AVX2 的 Linux x86_64 主机" >&2
        exit 1
    }
    for tool in git cmake c++ curl sha256sum ffmpeg; do command -v "$tool" >/dev/null; done
    grep MemTotal /proc/meminfo
    df -h .
    if [[ ! -d src/.git ]]; then git clone --no-checkout https://github.com/HoppouAI/Breeze-TTS-2.cpp.git src; fi
    git -C src checkout --detach "$revision"
    git -C src submodule update --init --recursive
    if ! git -C src apply --reverse --check "$script_dir/breeze-threads.patch" 2>/dev/null; then
        git -C src apply "$script_dir/breeze-threads.patch"
    fi
    cmake -S src -B build -DCMAKE_BUILD_TYPE=Release -DBREEZE_VULKAN=OFF
    cmake --build build --target breeze-server -j "${BUILD_JOBS:-2}"
    if [[ ! -f $model ]]; then
        curl -fL --retry 3 -C - "https://huggingface.co/HoppouAI/Breeze-TTS-2.cpp/resolve/$weights/$model" -o "$model.part"
        echo "$digest  $model.part" | sha256sum -c -
        mv "$model.part" "$model"
    fi
    echo "$digest  $model" | sha256sum -c -
}

make_voice() {
    local file="$voices/$1.wav"
    if [[ -f $file ]]; then echo "保留 $file"; return; fi
    curl --noproxy "*" -fsS --max-time 900 "$url/v1/audio/speech" --form-string "text=$reference" \
        --form-string "instruction=$2" --form-string 'cfg_scale=3' --form-string "seed=$3" \
        -o "$scratch/ref.pcm"
    test -s "$scratch/ref.pcm"
    ffmpeg -nostdin -v error -y -f s16le -ar 24000 -ac 1 -i "$scratch/ref.pcm" "$scratch/ref.wav"
    mv "$scratch/ref.wav" "$file"
    echo "请试听 $file"
}

case ${1:-} in
    install) mkdir -p "$home"; cd "$home"; install_cpu ;;
    start) cd "$home"; exec ./build/breeze-server "$model" --cpu --host 127.0.0.1 --port 8137 --ws-port -1 ;;
    voices)
        mkdir -p "$voices"
        scratch=$(mktemp -d "$voices/.generate.XXXXXXXX")
        trap 'rm -rf "$scratch"' EXIT
        make_voice male_calm '沉稳的中年男性，普通话标准，声音醇厚，清晰地讲解技术问题。' 17
        make_voice female_clear '知性成熟女性，普通话标准，明亮清晰，像老师一样耐心讲解。' 29
        make_voice male_young '年轻男性，普通话标准，声音清爽有活力，语气轻松亲切。' 41
        make_voice female_soft '温柔的年轻女性，普通话标准，柔和舒缓，像在讲述一个故事。' 53
        ;;
    *) echo "用法: $0 install|start|voices" >&2; exit 2 ;;
esac
