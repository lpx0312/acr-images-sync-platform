#!/bin/bash
#
# 阿里云 ACR 容器镜像管理脚本
# 集成 list, list-all, arch, clean, verify, delete 功能
#

set -euo pipefail

# ============ 配置区域 ============
REGION="cn-hangzhou"
REGISTRY="registry.cn-hangzhou.aliyuncs.com"
AUTH_SERVER="dockerauth.cn-hangzhou.aliyuncs.com"
NAMESPACE="lpx03"
DOCKER_SERVICE="registry.aliyuncs.com:cn-hangzhou:26842"

# Token 缓存
CACHED_TOKEN=""
TOKEN_EXPIRY=0
TOKEN_CACHE_DURATION=1500  # 25分钟

# 输入文件
REPO_LIST="repo.list"

# Dry run 模式
DRY_RUN=false

# ============ 颜色定义 ============
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# ============ 日志函数 ============
log_info()  { echo -e "${BLUE}[INFO]${NC} $*"; }
log_success(){ echo -e "${GREEN}[SUCCESS]${NC} $*"; }
log_warn()  { echo -e "${YELLOW}[WARN]${NC} $*"; }
log_error() { echo -e "${RED}[ERROR]${NC} $*"; }

# ============ 帮助信息 ============
show_help() {
    cat << EOF
阿里云 ACR 容器镜像管理脚本

用法: acr.sh <命令> [选项]

命令:
  list <repo> [--json]           列出单个 repo 的所有 tags
  list-all                       列出 repo.list 中所有镜像 (repo:tag)
  arch <repo:tag>                检测镜像支持的架构列表
  clean <repo> --suffix <suffix> 清理匹配后缀的 tags
  clean <repo> --pattern <regex> 按正则清理 tags
  clean-all --suffix <suffix>    清理所有 repo 中匹配后缀的 tags
  clean-all --pattern <regex>    清理所有 repo 中匹配正则的 tags
  verify [--pull] <repo:tag>     验证单个镜像 (--pull 完整拉取, 默认仅manifest)
  verify [--pull] <repo>         验证 repo 下所有 tags
  verify-all [--pull]             验证 repo.list 中所有镜像
  delete <repo:tag>              删除指定镜像
  delete --list <file>           从文件批量删除镜像
  check                          检查 repo.list 中不存在的 repo

通用选项:
  --dry-run    仅显示操作，不实际执行
  -h, --help   显示帮助信息

环境变量:
  ACR_USERNAME    镜像仓库用户名
  ACR_PASSWORD    镜像仓库密码

示例:
  export ACR_USERNAME="your_username"
  export ACR_PASSWORD="your_password"

  bash acr.sh list maven
  bash acr.sh list maven --json
  bash acr.sh list-all
  bash acr.sh arch maven:3.9.12
  bash acr.sh clean maven --suffix -linux-arm64
  bash acr.sh clean-all --pattern ".*-arm64.*"
  bash acr.sh verify maven:3.9.12
  bash acr.sh verify maven
  bash acr.sh verify-all
  bash acr.sh delete maven:3.9.12
  bash acr.sh delete --list delete.list
  bash acr.sh check
EOF
}

# ============ 检查依赖 ============
check_dependencies() {
    local missing=()
    for cmd in jq curl; do
        if ! command -v "$cmd" &> /dev/null; then
            missing+=("$cmd")
        fi
    done

    if [[ ${#missing[@]} -gt 0 ]]; then
        log_error "缺少依赖: ${missing[*]}"
        echo "请安装: apt install ${missing[*]}"
        exit 1
    fi
}

# ============ 检查环境变量 ============
check_env() {
    if [[ -z "$ACR_USERNAME" || -z "$ACR_PASSWORD" ]]; then
        log_error "缺少环境变量 ACR_USERNAME 或 ACR_PASSWORD"
        echo "请设置:"
        echo '  export ACR_USERNAME="your_username"'
        echo '  export ACR_PASSWORD="your_password"'
        exit 1
    fi
}

# ============ 获取 Token（带缓存） ============
get_token() {
    local scope="$1"
    local now
    now=$(date +%s)

    # 检查缓存是否有效（预留5分钟缓冲）
    if [[ -n "$CACHED_TOKEN" && $now -lt $((TOKEN_EXPIRY - 300)) ]]; then
        echo "$CACHED_TOKEN"
        return
    fi

    local token
    token=$(curl -s --connect-timeout 10 -m 30 -u "${ACR_USERNAME}:${ACR_PASSWORD}" \
        "https://${AUTH_SERVER}/auth" \
        -d "service=${DOCKER_SERVICE}" \
        -d "scope=${scope}" | jq -r '.token')

    if [[ -n "$token" && "$token" != "null" ]]; then
        CACHED_TOKEN="$token"
        TOKEN_EXPIRY=$((now + TOKEN_CACHE_DURATION))
    fi

    echo "$token"
}

# ============ skopeo 登录 ============
login_registry() {
    log_info "正在登录镜像仓库..."
    if echo "$ACR_PASSWORD" | skopeo login -u "$ACR_USERNAME" --password-stdin "$REGISTRY" 2>/dev/null; then
        log_success "登录成功"
    else
        log_error "登录失败"
        exit 1
    fi
}

# ============ 获取 repo 的所有 tags ============
get_tags() {
    local repo_name="$1"
    local token

    token=$(get_token "repository:${NAMESPACE}/${repo_name}:pull")

    if [[ -z "$token" || "$token" == "null" ]]; then
        log_error "获取 token 失败: ${repo_name}"
        return 1
    fi

    local response
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $token" \
        -H "Accept: application/vnd.docker.distribution.manifest.v2+json" \
        "https://${REGISTRY}/v2/${NAMESPACE}/${repo_name}/tags/list")

    if echo "$response" | jq -e '.tags' &>/dev/null; then
        echo "$response" | jq -r '.tags[]? // empty'
    else
        log_error "获取 tags 失败: $response"
        return 1
    fi
}

# ============ 获取 manifest ============
get_manifest() {
    local repo_name="$1"
    local tag="$2"

    local token
    token=$(get_token "repository:${NAMESPACE}/${repo_name}:pull")

    if [[ -z "$token" || "$token" == "null" ]]; then
        log_error "获取 token 失败: ${repo_name}:${tag}"
        return 1
    fi

    local accept_header="application/vnd.oci.image.index.v1+json,application/vnd.oci.image.manifest.v1+json,application/vnd.docker.distribution.manifest.v2+json,application/vnd.docker.distribution.manifest.list.v2+json"
    local manifest
    manifest=$(curl -sSL \
        -H "Authorization: Bearer $token" \
        -H "Accept: ${accept_header}" \
        "https://${REGISTRY}/v2/${NAMESPACE}/${repo_name}/manifests/${tag}")

    if [[ -z "$manifest" || "$manifest" == *"errors"* ]]; then
        return 1
    fi

    echo "$manifest"
}

# ============ 确认删除 ============
confirm_delete() {
    local items=("$@")
    local count=${#items[@]}

    if [[ $count -eq 0 ]]; then
        return 0
    fi

    echo "即将删除以下 $count 个镜像:"
    echo "-----------------------------------"
    for item in "${items[@]}"; do
        echo "  $item"
    done
    echo "-----------------------------------"

    if $DRY_RUN; then
        log_warn "[DRY-RUN] 跳过删除"
        return 0
    fi

    read -p "确认删除? (y/N) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        log_info "已取消删除"
        exit 0
    fi
}

# ============ 命令: list ============
cmd_list() {
    local repo_name=""
    local output_json=false

    while [[ $# -gt 0 ]]; do
        case "$1" in
            --json)
                output_json=true
                shift
                ;;
            -h|--help)
                cat << EOF
用法: acr.sh list <repo> [--json]

列出单个 repo 的所有 tags

选项:
  --json    输出 JSON 格式
  -h        显示帮助
EOF
                exit 0
                ;;
            *)
                repo_name="$1"
                shift
                ;;
        esac
    done

    if [[ -z "$repo_name" ]]; then
        log_error "请指定仓库名称"
        echo "用法: acr.sh list <repo> [--json]"
        exit 1
    fi

    local token
    token=$(get_token "repository:${NAMESPACE}/${repo_name}:pull")

    local response
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $token" \
        -H "Accept: application/vnd.docker.distribution.manifest.v2+json" \
        "https://${REGISTRY}/v2/${NAMESPACE}/${repo_name}/tags/list")

    if $output_json; then
        echo "$response" | jq .
    else
        echo "镜像: ${NAMESPACE}/${repo_name}"
        echo "================================"
        local tags=$(echo "$response" | jq -r '.tags[]? // empty' 2>/dev/null)
        if [[ -z "$tags" ]]; then
            echo "$response" | jq .
        else
            echo "$tags"
        fi
    fi
}

# ============ 命令: list-all ============
cmd_list_all() {
    local json_output=false

    while [[ $# -gt 0 ]]; do
        case "$1" in
            --json)
                json_output=true
                shift
                ;;
            -h|--help)
                cat << EOF
用法: acr.sh list-all [--json]

列出 repo.list 中所有镜像 (repo:tag 格式)

选项:
  --json    输出 JSON 格式
  -h        显示帮助
EOF
                exit 0
                ;;
            *)
                shift
                ;;
        esac
    done

    if [[ ! -f "$REPO_LIST" ]]; then
        log_error "未找到 ${REPO_LIST} 文件"
        exit 1
    fi

    check_dependencies
    check_env

    log_info "开始获取镜像列表..."

    local total_repos=0
    local total_tags=0
    local results=()

    while IFS= read -r repo_name || [[ -n "$repo_name" ]]; do
        [[ -z "$repo_name" || "$repo_name" =~ ^# ]] && continue

        total_repos=$((total_repos + 1))

        local tags
        if tags=$(get_tags "$repo_name" 2>/dev/null); then
            while IFS= read -r tag; do
                results+=("${repo_name}:${tag}")
                total_tags=$((total_tags + 1))
            done <<< "$tags"
        else
            log_warn "获取 ${repo_name} 失败"
        fi
    done < "$REPO_LIST"

    if $json_output; then
        printf '%s\n' "${results[@]}" | jq -R . | jq -s .
    else
        printf '%s\n' "${results[@]}"
    fi

    log_info "完成 - 仓库数: ${total_repos}, Tag 数: ${total_tags}"
}

# ============ 命令: arch ============
cmd_arch() {
    local image_ref=""

    while [[ $# -gt 0 ]]; do
        case "$1" in
            -h|--help)
                cat << EOF
用法: acr.sh arch <repo:tag>

检测镜像支持的架构列表

示例:
  acr.sh arch maven:3.9.12
  acr.sh arch registry.cn-hangzhou.aliyuncs.com/lpx03/maven:3.9.12
EOF
                exit 0
                ;;
            *)
                image_ref="$1"
                shift
                ;;
        esac
    done

    if [[ -z "$image_ref" ]]; then
        log_error "请指定镜像地址"
        echo "用法: acr.sh arch <repo:tag>"
        exit 1
    fi

    log_info "检测镜像架构: $image_ref"

    # 解析: tag, repo, reg
    local image="${image_ref#http://}"
    image="${image#https://}"

    local tag="${image##*:}"
    local repo_and_reg="${image%:*}"
    local repo="${repo_and_reg#*/}"
    local reg="${repo_and_reg%%/*}"

    # 如果 reg 不包含 .，说明是简写格式 (如 maven:3.5.4-jdk-8)
    if [[ "$reg" != *.* ]]; then
        reg="$REGISTRY"
        repo="${NAMESPACE}/${repo_and_reg}"
    fi

    # 获取 manifest
    local base_url="https://${reg}"
    local manifest_url="${base_url}/v2/${repo}/manifests/${tag}"

    local scope="repository:${repo}:pull"
    local token
    token=$(curl -s --connect-timeout 10 -m 30 -u "${ACR_USERNAME}:${ACR_PASSWORD}" \
        "https://${AUTH_SERVER}/auth" \
        -d "service=${DOCKER_SERVICE}" \
        -d "scope=${scope}" | jq -r '.token')

    if [[ -z "$token" || "$token" == "null" ]]; then
        log_error "获取 token 失败"
        return 1
    fi

    local accept_header="application/vnd.oci.image.index.v1+json,application/vnd.docker.distribution.manifest.list.v2+json"
    local manifest
    manifest=$(curl -sSL \
        -H "Authorization: Bearer ${token}" \
        -H "Accept: ${accept_header}" \
        "$manifest_url")

    if [[ -z "$manifest" || "$manifest" == *"errors"* ]]; then
        log_error "获取 manifest 失败"
        return 1
    fi

    if echo "$manifest" | jq -e '.manifests | type == "array"' &>/dev/null; then
        local arches
        arches=$(echo "$manifest" | jq -r "
            [.manifests[] |
                select(
                    .platform != null
                    and (.platform.os // \"\") == \"linux\"
                    and (.platform.architecture // \"\") != \"\"
                    and .platform.architecture != \"unknown\"
                ) |
                .platform.architecture
            ] | unique | .[]
        " 2>/dev/null | grep -v '^$')

        if [[ -n "$arches" ]]; then
            log_success "检测到架构: $(echo "$arches" | tr '\n' ' ')"
            echo "$arches"
            return 0
        fi
    else
        local arch
        arch=$(echo "$manifest" | jq -r '.architecture // empty' 2>/dev/null)
        if [[ -n "$arch" && "$arch" != "unknown" && "$arch" != "null" ]]; then
            log_success "检测到架构: $arch"
            echo "$arch"
            return 0
        fi
    fi

    log_error "无法解析镜像架构: $image_ref"
    return 1
}

# ============ 命令: clean ============
cmd_clean() {
    local repo_name=""
    local mode=""  # suffix or pattern
    local value=""

    while [[ $# -gt 0 ]]; do
        case "$1" in
            --suffix)
                mode="suffix"
                value="$2"
                shift 2
                ;;
            --pattern)
                mode="pattern"
                value="$2"
                shift 2
                ;;
            -h|--help)
                cat << EOF
用法: acr.sh clean <repo> --suffix <suffix>
       acr.sh clean <repo> --pattern <regex>

清理匹配条件的 tags

选项:
  --suffix <suffix>    按后缀匹配 (如 -linux-arm64)
  --pattern <regex>    按正则匹配 (如 .*-arm64.*)
  --dry-run            仅显示不删除
  -h                   显示帮助

示例:
  acr.sh clean maven --suffix -linux-arm64
  acr.sh clean maven --pattern ".*-arm64.*"
EOF
                exit 0
                ;;
            *)
                repo_name="$1"
                shift
                ;;
        esac
    done

    if [[ -z "$repo_name" || -z "$mode" || -z "$value" ]]; then
        log_error "参数不完整"
        echo "用法: acr.sh clean <repo> --suffix <suffix> | --pattern <regex>"
        exit 1
    fi

    check_dependencies
    check_env

    if ! $DRY_RUN; then
        login_registry
    else
        log_warn "[DRY-RUN] 模式"
    fi

    log_info "获取 ${repo_name} 的 tags..."

    local tags
    if ! tags=$(get_tags "$repo_name" 2>/dev/null); then
        log_error "获取 tags 失败"
        exit 1
    fi

    local matched_tags=()
    while IFS= read -r tag; do
        local matched=false
        case "$mode" in
            suffix)
                if [[ "$tag" == *"${value}" ]]; then
                    matched=true
                fi
                ;;
            pattern)
                if [[ "$tag" =~ $value ]]; then
                    matched=true
                fi
                ;;
        esac

        if $matched; then
            matched_tags+=("${repo_name}:${tag}")
        fi
    done <<< "$tags"

    if [[ ${#matched_tags[@]} -eq 0 ]]; then
        log_info "没有匹配的 tags"
        return 0
    fi

    confirm_delete "${matched_tags[@]}"

    local deleted=0
    local failed=0
    for item in "${matched_tags[@]}"; do
        local repo="${item%:*}"
        local tag="${item##*:}"
        local full_image="${REGISTRY}/${NAMESPACE}/${repo}:${tag}"

        if $DRY_RUN; then
            log_info "[DRY-RUN] 将删除: ${full_image}"
            deleted=$((deleted + 1))
        else
            if skopeo delete --creds "${ACR_USERNAME}:${ACR_PASSWORD}" "docker://${full_image}" 2>/dev/null; then
                log_success "已删除: ${full_image}"
                deleted=$((deleted + 1))
            else
                log_error "删除失败: ${full_image}"
                failed=$((failed + 1))
            fi
        fi
    done

    log_info "完成 - 删除: ${deleted}, 失败: ${failed}"
    [[ $failed -gt 0 ]] && exit 2
}

# ============ 命令: clean-all ============
cmd_clean_all() {
    local mode=""
    local value=""

    while [[ $# -gt 0 ]]; do
        case "$1" in
            --suffix)
                mode="suffix"
                value="$2"
                shift 2
                ;;
            --pattern)
                mode="pattern"
                value="$2"
                shift 2
                ;;
            -h|--help)
                cat << EOF
用法: acr.sh clean-all --suffix <suffix>
       acr.sh clean-all --pattern <regex>

清理所有 repo 中匹配条件的 tags

选项:
  --suffix <suffix>    按后缀匹配 (如 -linux-arm64)
  --pattern <regex>    按正则匹配 (如 .*-arm64.*)
  --dry-run            仅显示不删除
  -h                   显示帮助

示例:
  acr.sh clean-all --suffix -linux-arm64
  acr.sh clean-all --pattern ".*-arm64.*"
EOF
                exit 0
                ;;
            *)
                shift
                ;;
        esac
    done

    if [[ -z "$mode" || -z "$value" ]]; then
        log_error "参数不完整"
        echo "用法: acr.sh clean-all --suffix <suffix> | --pattern <regex>"
        exit 1
    fi

    if [[ ! -f "$REPO_LIST" ]]; then
        log_error "未找到 ${REPO_LIST} 文件"
        exit 1
    fi

    check_dependencies
    check_env

    if ! $DRY_RUN; then
        login_registry
    else
        log_warn "[DRY-RUN] 模式"
    fi

    log_info "开始清理所有匹配 tags..."

    local total_repos=0
    local total_matched=0
    local total_deleted=0
    local total_failed=0
    local all_matched=()

    while IFS= read -r repo_name || [[ -n "$repo_name" ]]; do
        [[ -z "$repo_name" || "$repo_name" =~ ^# ]] && continue

        total_repos=$((total_repos + 1))

        local tags
        if ! tags=$(get_tags "$repo_name" 2>/dev/null); then
            log_warn "获取 ${repo_name} 失败"
            continue
        fi

        while IFS= read -r tag; do
            local matched=false
            case "$mode" in
                suffix)
                    if [[ "$tag" == *"${value}" ]]; then
                        matched=true
                    fi
                    ;;
                pattern)
                    if [[ "$tag" =~ $value ]]; then
                        matched=true
                    fi
                    ;;
            esac

            if $matched; then
                all_matched+=("${repo_name}:${tag}")
                total_matched=$((total_matched + 1))
            fi
        done <<< "$tags"
    done < "$REPO_LIST"

    if [[ $total_matched -eq 0 ]]; then
        log_info "没有找到匹配的 tags"
        return 0
    fi

    confirm_delete "${all_matched[@]}"

    for item in "${all_matched[@]}"; do
        local repo="${item%:*}"
        local tag="${item##*:}"
        local full_image="${REGISTRY}/${NAMESPACE}/${repo}:${tag}"

        if $DRY_RUN; then
            log_info "[DRY-RUN] 将删除: ${full_image}"
            total_deleted=$((total_deleted + 1))
        else
            if skopeo delete --creds "${ACR_USERNAME}:${ACR_PASSWORD}" "docker://${full_image}" 2>/dev/null; then
                log_success "已删除: ${full_image}"
                total_deleted=$((total_deleted + 1))
            else
                log_error "删除失败: ${full_image}"
                total_failed=$((total_failed + 1))
            fi
        fi
    done

    log_info "完成 - 仓库: ${total_repos}, 匹配: ${total_matched}, 删除: ${total_deleted}, 失败: ${total_failed}"
    [[ $total_failed -gt 0 ]] && exit 2
}

# ============ 命令: verify ============
cmd_verify() {
    local target=""
    local pull_mode=false

    while [[ $# -gt 0 ]]; do
        case "$1" in
            -h|--help)
                cat << EOF
用法: acr.sh verify [--pull] <repo:tag>
       acr.sh verify [--pull] <repo>
       acr.sh verify-all [--pull]

验证镜像完整性

默认模式: HTTP manifest 校验 (仅拉取 manifest, 数KB流量, 快速)
--pull 模式: docker pull 完整拉取 (检测 layer 是否损坏, 慢但彻底)

选项:
  --pull    完整拉取验证
  -h        显示帮助

示例:
  acr.sh verify maven:3.9.12           # 快速 manifest 校验
  acr.sh verify --pull maven:3.9.12    # 完整拉取验证
  acr.sh verify maven                  # 验证 repo 下所有 tags
  acr.sh verify-all                    # 验证 repo.list 中所有镜像
EOF
                exit 0
                ;;
            --pull)
                pull_mode=true
                shift
                ;;
            *)
                target="$1"
                shift
                ;;
        esac
    done

    if [[ -z "$target" ]]; then
        log_error "请指定镜像或仓库"
        echo "用法: acr.sh verify [--pull] <repo:tag> | <repo>"
        exit 1
    fi

    check_dependencies
    check_env

    # 判断是 repo:tag 还是 repo
    local verify_mode="single"
    if [[ "$target" != *":"* ]]; then
        verify_mode="repo"
    fi

    verify_single() {
        local image_ref="$1"
        local repo="${image_ref%:*}"
        local tag="${image_ref##*:}"
        local full_image="${REGISTRY}/${NAMESPACE}/${image_ref}"

        if $pull_mode; then
            # 完整拉取验证: docker pull
            if docker pull "$full_image" &>/dev/null; then
                echo -e "${GREEN}OK${NC}    $image_ref"
                return 0
            else
                echo -e "${RED}FAILED${NC} $image_ref"
                return 1
            fi
        else
            # 轻量验证: 仅通过 HTTP API 拉取 manifest (几KB), 不下载镜像
            local manifest
            if manifest=$(get_manifest "$repo" "$tag" 2>/dev/null); then
                if [[ -n "$manifest" && "$manifest" != *"errors"* ]]; then
                    echo -e "${GREEN}OK${NC}    $image_ref"
                    return 0
                fi
            fi

            echo -e "${RED}FAILED${NC} $image_ref"
            return 1
        fi
    }

    local ok_count=0
    local fail_count=0
    local failed_list=()

    if $pull_mode; then
        log_info "完整拉取验证模式 (docker pull)"
    else
        log_info "快速验证模式 (HTTP manifest 校验)"
    fi

    case "$verify_mode" in
        single)
            if verify_single "$target"; then
                ok_count=1
            else
                fail_count=1
                failed_list+=("$target")
            fi
            ;;
        repo)
            log_info "验证仓库: $target"

            local tags
            if ! tags=$(get_tags "$target" 2>/dev/null); then
                log_error "获取 tags 失败"
                exit 1
            fi

            while IFS= read -r tag; do
                if verify_single "${target}:${tag}"; then
                    ok_count=$((ok_count + 1))
                else
                    fail_count=$((fail_count + 1))
                    failed_list+=("${target}:${tag}")
                fi
            done <<< "$tags"
            ;;
    esac

    echo "-----------------------------------"
    log_info "验证完成 - 成功: ${ok_count}, 失败: ${fail_count}"

    if [[ ${#failed_list[@]} -gt 0 ]]; then
        echo ""
        echo "问题镜像列表:"
        echo "-------------------------------------------"
        for item in "${failed_list[@]}"; do
            echo "  $item"
        done
        echo "-------------------------------------------"
        exit 2
    fi
}

# ============ 命令: verify-all ============
cmd_verify_all() {
    local pull_mode=false

    while [[ $# -gt 0 ]]; do
        case "$1" in
            -h|--help)
                cat << EOF
用法: acr.sh verify-all [--pull]

验证 repo.list 中所有镜像

默认模式: HTTP manifest 校验 (仅拉取 manifest, 数KB流量, 快速)
--pull 模式: docker pull 完整拉取 (检测 layer 是否损坏, 慢但彻底)

选项:
  --pull    完整拉取验证
  -h        显示帮助
EOF
                exit 0
                ;;
            --pull)
                pull_mode=true
                shift
                ;;
            *)
                shift
                ;;
        esac
    done

    if [[ ! -f "$REPO_LIST" ]]; then
        log_error "未找到 ${REPO_LIST} 文件"
        exit 1
    fi

    check_dependencies
    check_env

    if $pull_mode; then
        log_info "开始完整拉取验证所有镜像 (docker pull)..."
    else
        log_info "开始快速验证所有镜像 (HTTP manifest 校验)..."
    fi

    local total_repos=0
    local ok_count=0
    local fail_count=0
    local failed_list=()

    while IFS= read -r repo_name || [[ -n "$repo_name" ]]; do
        [[ -z "$repo_name" || "$repo_name" =~ ^# ]] && continue

        total_repos=$((total_repos + 1))

        local tags
        if ! tags=$(get_tags "$repo_name" 2>/dev/null); then
            log_warn "获取 ${repo_name} 失败"
            continue
        fi

        while IFS= read -r tag; do
            local full_image="${repo_name}:${tag}"
            local passed=false

            if $pull_mode; then
                if docker pull "${REGISTRY}/${NAMESPACE}/${full_image}" &>/dev/null; then
                    passed=true
                fi
            else
                local manifest
                if manifest=$(get_manifest "$repo_name" "$tag" 2>/dev/null); then
                    if [[ -n "$manifest" && "$manifest" != *"errors"* ]]; then
                        passed=true
                    fi
                fi
            fi

            if $passed; then
                echo -e "${GREEN}OK${NC}    ${full_image}"
                ok_count=$((ok_count + 1))
            else
                echo -e "${RED}FAILED${NC} ${full_image}"
                fail_count=$((fail_count + 1))
                failed_list+=("${full_image}")
            fi
        done <<< "$tags"
    done < "$REPO_LIST"

    echo "==========================================="
    log_info "验证完成 - 仓库: ${total_repos}, 成功: ${ok_count}, 失败: ${fail_count}"

    if [[ ${#failed_list[@]} -gt 0 ]]; then
        echo ""
        echo "问题镜像列表:"
        echo "-------------------------------------------"
        for item in "${failed_list[@]}"; do
            echo "  $item"
        done
        echo "-------------------------------------------"
        exit 2
    fi
}

# ============ 命令: delete ============
cmd_delete() {
    local mode="single"  # single, list
    local file=""
    local items=()

    while [[ $# -gt 0 ]]; do
        case "$1" in
            --list)
                mode="list"
                file="$2"
                shift 2
                ;;
            -h|--help)
                cat << EOF
用法: acr.sh delete <repo:tag>
       acr.sh delete <repo:tag> <repo:tag> ...
       acr.sh delete --list <file>

删除指定镜像或从列表批量删除

选项:
  --list <file>    从文件读取 repo:tag 列表 (每行一个)
  --dry-run        仅显示不删除
  -h               显示帮助

示例:
  acr.sh delete maven:3.9.12
  acr.sh delete maven:3.9.12 nginx:1.28
  acr.sh delete --list delete.list
EOF
                exit 0
                ;;
            *)
                items+=("$1")
                shift
                ;;
        esac
    done

    check_dependencies
    check_env

    if [[ "$mode" == "list" ]]; then
        if [[ ! -f "$file" ]]; then
            log_error "文件不存在: $file"
            exit 1
        fi
        while IFS= read -r line || [[ -n "$line" ]]; do
            [[ -n "$line" ]] && items+=("$line")
        done < "$file"
    fi

    if [[ ${#items[@]} -eq 0 ]]; then
        log_error "请指定要删除的镜像"
        echo "用法: acr.sh delete <repo:tag> | --list <file>"
        exit 1
    fi

    confirm_delete "${items[@]}"

    if $DRY_RUN; then
        log_warn "[DRY-RUN] 跳过删除"
        return 0
    fi

    login_registry

    local deleted=0
    local failed=0

    for item in "${items[@]}"; do
        local full_image="${REGISTRY}/${NAMESPACE}/${item}"

        if skopeo delete --creds "${ACR_USERNAME}:${ACR_PASSWORD}" "docker://${full_image}" 2>/dev/null; then
            log_success "已删除: ${full_image}"
            deleted=$((deleted + 1))
        else
            log_error "删除失败: ${full_image}"
            failed=$((failed + 1))
        fi
    done

    log_info "完成 - 删除: ${deleted}, 失败: ${failed}"
    [[ $failed -gt 0 ]] && exit 2
}

# ============ 命令: check ============
cmd_check() {
    while [[ $# -gt 0 ]]; do
        case "$1" in
            -h|--help)
                cat << EOF
用法: acr.sh check

检查 repo.list 中不存在的 repo (无任何 tag 的 repo)

选项:
  -h        显示帮助

示例:
  acr.sh check
EOF
                exit 0
                ;;
            *)
                shift
                ;;
        esac
    done

    if [[ ! -f "$REPO_LIST" ]]; then
        log_error "未找到 ${REPO_LIST} 文件"
        exit 1
    fi

    check_dependencies
    check_env

    log_info "检查 repo.list 中不存在的仓库..."

    local total=0
    local exists=0
    local missing=0
    local missing_list=()

    while IFS= read -r repo_name || [[ -n "$repo_name" ]]; do
        [[ -z "$repo_name" || "$repo_name" =~ ^# ]] && continue

        total=$((total + 1))

        local tags
        if tags=$(get_tags "$repo_name" 2>/dev/null); then
            if [[ -n "$tags" ]]; then
                exists=$((exists + 1))
                continue
            fi
        fi

        # 没有 tag 或获取失败，视为不存在
        missing=$((missing + 1))
        missing_list+=("$repo_name")
        echo -e "${YELLOW}MISSING${NC}  $repo_name"
    done < "$REPO_LIST"

    echo "==========================================="
    log_info "检查完成 - 总数: ${total}, 存在: ${exists}, 不存在: ${missing}"

    if [[ ${#missing_list[@]} -gt 0 ]]; then
        echo ""
        echo "不存在的 repo 列表 (可从 repo.list 中删除):"
        echo "-------------------------------------------"
        for item in "${missing_list[@]}"; do
            echo "  $item"
        done
        echo "-------------------------------------------"
    fi
}

# ============ 主程序 ============
main() {
    if [[ $# -eq 0 ]]; then
        show_help
        exit 0
    fi

    # 解析全局选项
    while [[ $# -gt 0 ]]; do
        case "$1" in
            --dry-run)
                DRY_RUN=true
                shift
                ;;
            -h|--help)
                show_help
                exit 0
                ;;
            *)
                break
                ;;
        esac
    done

    if [[ $# -eq 0 ]]; then
        show_help
        exit 0
    fi

    local command="$1"
    shift

    case "$command" in
        list)
            cmd_list "$@"
            ;;
        list-all)
            cmd_list_all "$@"
            ;;
        arch)
            cmd_arch "$@"
            ;;
        clean)
            cmd_clean "$@"
            ;;
        clean-all)
            cmd_clean_all "$@"
            ;;
        verify)
            cmd_verify "$@"
            ;;
        verify-all)
            cmd_verify_all "$@"
            ;;
        delete)
            cmd_delete "$@"
            ;;
        check)
            cmd_check "$@"
            ;;
        help|--help|-h)
            show_help
            ;;
        *)
            log_error "未知命令: $command"
            echo "用法: acr.sh <命令>"
            show_help
            exit 1
            ;;
    esac
}

main "$@"
