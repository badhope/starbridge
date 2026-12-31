<template>
  <el-dialog
    v-model="visible"
    class="sb-dialog help-dialog"
    width="min(680px, 92vw)"
    align-center
    append-to-body
    :show-close="false"
  >
    <template #header>
      <div class="dialog-head">
        <div>
          <span class="dialog-kicker">观星指南</span>
          <h2 class="dialog-title">怎么在星桥互相点亮</h2>
        </div>
        <button
          class="dialog-close"
          type="button"
          aria-label="关闭使用帮助"
          @click="visible = false"
        >
          <AppIcon name="x" :size="17" />
        </button>
      </div>
    </template>

    <div ref="helpBody" class="help-body">
      <p class="help-lead">
        星桥不是刷量场，而是开源项目之间的互相点亮：你帮喜欢的项目点 Star 或 Fork，自己的项目也会被社区看见；谁帮过你，会留在回赞提醒里，等你有来有往地回一颗星。
      </p>

      <ol class="help-steps">
        <li v-for="step in steps" :key="step.no" class="help-step">
          <span class="help-step-no">{{ step.no }}</span>
          <div class="help-step-text">
            <strong>{{ step.title }}</strong>
            <p>{{ step.desc }}</p>
          </div>
        </li>
      </ol>

      <section class="help-rules" aria-label="核心规则">
        <h3>先记住三条规则</h3>
        <ul>
          <li>
            <span class="help-rule-dot"></span>
            <p><strong>有来有往，1:1 回 Star：</strong>别人帮你点 Star 后，会出现在「回赞提醒」，点一下就能回 Star；没有付费加权、次数买卖或虚拟货币。</p>
          </li>
          <li>
            <span class="help-rule-dot"></span>
            <p><strong>自己的项目不能自己帮点：</strong>自己的 Star / Fork 按钮会置灰，点「分享给朋友」把链接发给朋友，对方登录后就能来帮你点。</p>
          </li>
          <li>
            <span class="help-rule-dot"></span>
            <p><strong>发布免费，只收公开仓库：</strong>「我的仓库」里可以发布或管理项目：只能发布自己名下、或当前账号有推送权限的组织仓库；仓库官方简介、主语言和平台 Star / Fork 数会自动读取。</p>
          </li>
        </ul>
      </section>

      <section class="help-faq" aria-label="常见问题">
        <h3>常见问题</h3>
        <details v-for="item in faqs" :key="item.q" class="help-faq-item">
          <summary>
            <span>{{ item.q }}</span>
            <AppIcon name="chevron-down" :size="15" class="help-faq-arrow" />
          </summary>
          <p>{{ item.a }}</p>
        </details>
      </section>

      <div class="help-cta">
        <div class="help-cta-copy">
          <strong>{{ logined ? '准备好了吗？' : '登录后就能开始互助' }}</strong>
          <span>
            {{
              logined
                ? '去项目广场帮喜欢的项目点亮第一颗星，或者到「我的仓库」发布自己的项目。'
                : `使用 ${platformLabel} 一键登录，无需单独注册或设置密码。`
            }}
          </span>
        </div>
        <button
          v-if="!logined"
          class="sb-btn sb-btn-primary sb-btn-lg help-cta-btn"
          type="button"
          @click="loginNow"
        >
          <AppIcon name="github" :size="17" />
          使用 {{ type }} 登录开始
        </button>
        <button
          v-else
          class="sb-btn sb-btn-primary sb-btn-lg help-cta-btn"
          type="button"
          @click="visible = false"
        >
          开始逛广场
          <AppIcon name="arrow-up-right" :size="16" />
        </button>
      </div>

      <p class="help-policy-note">
        <button type="button" class="help-policy-link" @click="openPolicy">
          查看《使用公约与免责声明》
        </button>
        <span> · 帮点有每日上限，请慢一点</span>
      </p>

      <p v-if="repoUrl" class="help-repo-note">
        还有问题？
        <a :href="repoUrl" target="_blank" rel="noopener noreferrer">
          到开源仓库提 Issue
          <AppIcon name="arrow-up-right" :size="13" />
        </a>
      </p>
    </div>
  </el-dialog>
</template>

<script>
import bus from '@/lib/bus.js'
import { goLogin, getUserType, isLogin } from '@/api/login.js'
import { siteConfig } from '@/config'

export default {
  name: 'HelpGuide',
  data() {
    return {
      visible: false,
      logined: isLogin(),
      type: getUserType(),
      giteeEnabled: siteConfig.giteeEnabled,
      repoUrl: siteConfig.repoUrl,
      steps: [
        {
          no: '01',
          title: '登录账号',
          desc: '用代码托管平台账号一键登录，不需要单独注册或记新密码。',
        },
        {
          no: '02',
          title: '帮喜欢的项目点亮',
          desc: '点项目标题先看站内详情，再点「帮点 Star」或「Fork 仓库」；详情里还能看到谁帮过 TA、作者的其他项目。',
        },
        {
          no: '03',
          title: '发布自己的仓库',
          desc: '到「我的仓库」发布公开仓库并写一句推荐语；官方简介、主语言和平台 Star / Fork 数会自动读取。',
        },
        {
          no: '04',
          title: '分享给朋友，记得回 Star',
          desc: '自己的项目不能自己帮点，点「分享给朋友」请朋友来帮点；谁帮过你会出现在「回赞提醒」，一键回 Star。',
        },
      ],
      faqs: [
        {
          q: '没登录可以先看看吗？',
          a: '可以浏览项目广场、点开项目详情看完整介绍、主题、帮过这个项目的伙伴和作者的其他项目；帮点 Star、Fork 仓库、发布仓库和使用回赞提醒需要先登录。',
        },
        {
          q: '项目详情里能看到什么？',
          a: '点卡片上的项目标题即可打开站内详情：完整推荐语与仓库简介、主语言、平台与本站 Star / Fork、主题标签、项目主页、最近帮点 / Fork 的伙伴，以及同作者的其他项目。详情里可以直接帮点 Star、Fork、查看仓库或分享，作者本人还能在里面直接编辑或删除仓库；点击作者的其他项目会在原地切换，不用离开页面。',
        },
        {
          q: 'Star 和 Fork 有什么区别？',
          a: 'Star 是点亮支持，表示你喜欢或认可这个项目；Fork 是在你自己的 GitHub 账号下创建一份仓库副本，方便跟进或二次开发。星桥会分别记录本站帮点数和 Fork 数。',
        },
        {
          q: '回赞提醒是怎么算的？',
          a: '目前按 Star 做 1:1 对等回赞：谁帮你点过 Star 而你还没回，就会出现在回赞提醒里，点「一键回 Star」即可。别人新帮你点 Star 后，开着的页面会在 20 秒内弹出「回赞提醒」，点「去回 Star」直接定位到回赞卡；离开后再回来也会补一次提醒，标记看过之后不会重复打扰，直到有人再次帮你点。Fork 单独计数，暂不计入回赞提醒。',
        },
        {
          q: '为什么我自己的项目按钮是灰的？',
          a: '自己的项目不能自己点 Star 或 Fork，避免自刷数据。点卡片上的「分享给朋友」，把项目链接发给朋友，对方打开并登录后就能帮你点亮。',
        },
        {
          q: '分享链接给朋友后会发生什么？',
          a: '现在分享出去的是 /s/ 项目链接，微信、QQ 转发时会带项目名和简介预览；分享弹窗里还可以点「二维码」生成扫码入口，适合电脑和手机互传。朋友点开后直接进入星桥的项目页，登录后可以点「帮点 Star」或「Fork 仓库」，不用再教对方从哪里找入口。',
        },
        {
          q: '在哪里查看我帮过谁、谁帮过我？',
          a: '在「我的仓库」顶部可以看到发布仓库、收到帮点、收到 Fork 和我帮过的项目总览；「收到帮点 / 收到 Fork」点「明细」能看谁帮了你、帮的是哪个项目，我帮过的项目点「查看记录」也能查看。还没回 Star 的伙伴会出现在「回赞提醒」里，点一下就能回 Star。',
        },
        {
          q: '怎么快速找到想找的项目？',
          a: '在项目广场上方输入项目名、作者名、语言或关键词即可搜索，点卡片上的语言标签或详情里的主题也能直接按它筛选，结果仍按作者分组；排序支持「最近活跃」「最新发布」「帮点最多」「Fork 最多」。',
        },
        {
          q: '广场里为什么只看到某个作者的第一个仓库？',
          a: '同一个作者有 3 个及以上仓库时，广场默认先展示第一个，其余收在卡片底部的「展开其余 N 个仓库」里，点一下就能展开全部，再点可收起；搜索时结果会自动全部展开，「我的仓库」也始终平铺显示所有自己的仓库。',
        },
        {
          q: '怎么把星桥徽章或数据卡挂回我的仓库？',
          a: '在项目卡片或详情里点「分享给朋友」，弹窗里会看到「README 徽章」和「README 数据卡」两份预览与 Markdown，点复制后粘贴到仓库 README 即可。徽章显示本站帮点数；数据卡还会带简介、主语言和平台 Star / Fork，地址末尾加 ?theme=light 即可换亮色。读者点进来会先看到项目公开页，再登录帮点。',
        },
        {
          q: '有安卓和 Windows 客户端吗？',
          a: '有。安卓可以直接下载 APK 安装，Windows 提供安装包、单文件便携版与免安装 zip；客户端打开后直接进入星桥，账号、项目和回赞记录与网页版同步。浏览器支持安装时（Chrome / Edge 等），页脚或移动端账户抽屉会出现「安装到桌面」按钮，点一下就能把网页版装成独立应用，已安装的 PWA 应用图标还会显示待回 Star 的角标数；在安卓上把 GitHub / Gitee 仓库链接分享给星桥，还会自动打开发布框并填好仓库地址。下载地址在开源仓库的 Releases 页面，页脚「下载 App」可直达。',
        },
        {
          q: '发布仓库收费吗？',
          a: '免费发布，不收上架费，也没有邀请码门槛或付费加权；只能发布自己名下、或当前账号有推送权限的组织仓库，不能替别人发布。星桥只记录真实登录用户完成的 Star 与 Fork 操作。',
        },
        {
          q: '每天能点多少 Star / Fork？会被风控吗？',
          a: '星桥默认每个账号每天（北京时间 0 点重置）最多帮点 15 个 Star、Fork 10 个仓库，每分钟最多 5 次，两次至少间隔 3 秒；这是为了保护账号，尽量别触发 GitHub / Gitee 的风控。限额是保守护栏，不能替代平台规则，也不要在站外或手动连续快速操作。',
        },
        {
          q: '点完 Star 之后还能做什么？',
          a: '如果项目真的对你有用，最好再去仓库读读 README，提个 issue、补段文档或修个小 bug，送作者一个小 PR。项目详情和公开项目页都放了「找 good first issue / 提 Issue / 提 PR」的快捷入口，点一下就能去官方仓库页面。Star 是打个照面，实际贡献比数字更长久。',
        },
        {
          q: '第一次参与开源，不知道从哪里开始？',
          a: '先挑一个小目标：找一个带 good first issue 标签的问题，复现它、补充环境信息，或者改一处文档/错别字都算贡献。提 issue 时写清复现步骤、实际结果和期望结果，比只回一句 +1 更有用。想参与星桥本身可以看仓库里的 docs/CONTRIBUTING.md，里面有本地开发、测试和提 PR 的步骤。',
        },
        {
          q: '「收藏」和「帮点 Star」有什么区别？',
          a: '收藏只是给自己留个「稍后再看」的记号，不会替别人增加帮点数，也不占用每天 Star 限额。在项目详情点「收藏」后，可以在「我的仓库」顶部的「我的收藏」里找到它，打开详情、去看仓库、取消收藏；仓库被作者删除后会自动从收藏列表消失。想支持作者时再点「帮点 Star」或去仓库提个 issue / 小 PR。',
        },
        {
          q: '怎么查看某位作者的全部项目，或订阅星桥更新？',
          a: '在项目详情或公开项目页点作者名，会打开作者主页 /u/作者名，能看到他/她在星桥的全部公开项目与收到的帮点 / Fork 汇总。想订阅最新项目，可以把 https://starbridge.badhope.top/feed.xml 加到支持 Atom 的阅读器里。',
        },
        {
          q: '发现不合适或虚假的项目，怎么举报？',
          a: '登录后在项目详情底部点「举报这个项目」，选择原因并补充说明。同一项目管理员只会看到一条待处理举报，不会公开举报人身份；核实后会驳回或下架项目。请勿恶意重复举报。',
        },
        {
          q: '通知中心和「回赞提醒」有什么区别？',
          a: '通知中心只记录别人真实帮你点过 Star 或 Fork 的历史，可以按未读 / Star / Fork 筛选，单条或全部标为已读，点开一条会进入项目详情；「回赞提醒」是提醒你有人帮了你、而对方还有你没回 Star 的仓库，点一下可以直接去回 Star。两者都在顶栏铃铛 / 提醒卡里，不会后台自动帮你点 Star。',
        },
        {
          q: '广场卡片看起来太挤或太松，可以调吗？',
          a: '可以。广场搜索栏右侧有「舒适 / 紧凑」密度切换：紧凑视图会收紧卡片内边距、压缩描述行数并收起次要官方简介，适合一次浏览更多项目；选择保存在当前设备的浏览器本地存储里，不会上传，也不会影响账号数据。',
        },
        {
          q: '怎么关注作者？关注后会发生什么？',
          a: '在项目详情的作者行，或公开作者主页 /u/作者名 上点「关注作者」即可。关注后在桌面账户菜单或手机账户抽屉的「关注的作者」里能看到列表并随时取消；作者之后在星桥发布新项目，会在通知中心的「关注动态」里提醒你。关注只方便发现新项目，不会改变 1:1 帮点与回赞规则。',
        },
        {
          q: '广场里的「最近互助」是什么？',
          a: '它是公开的真实互助动态：只展示最近发生的 Star 与 Fork（谁帮哪个项目点亮、什么时候），点一条可以直接打开项目详情。桌面端在右侧栏，手机端在广场上方的折叠区；只显示公开昵称与项目，不展示任何账号内部 ID。',
        },
        {
          q: '通知中心的「关注动态」和收到 Star / Fork 通知怎么区分？',
          a: '通知中心用页签区分：收到 Star、收到 Fork 是别人帮了你；关注动态是你关注的作者发布了新项目。通知可以单条或全部标为已读，点开任一条都会进入对应项目详情；取消关注后，相关关注动态会自动收起。',
        },
        {
          q: '同一个项目收到很多条通知，能合在一起看吗？',
          a: '可以。通知中心右上角有「逐条 / 按项目」切换：按项目会把同一仓库的 Star、Fork 和关注动态合并成一组，显示参与人、动态总数和未读数；点「标为已读」会一次清掉这个项目的全部未读，点卡片本身会标为已读并直达项目详情，不影响其他项目的未读状态。',
        },
      ],
    }
  },
  computed: {
    platformLabel() {
      return this.giteeEnabled ? 'GitHub 或 Gitee' : 'GitHub'
    },
  },
  methods: {
    open() {
      this.logined = isLogin()
      this.type = getUserType()
      this.visible = true
      this.$nextTick(() => {
        if (this.$refs.helpBody) this.$refs.helpBody.scrollTop = 0
      })
    },
    loginNow() {
      this.visible = false
      goLogin(this.type || 'GitHub')
    },
    openPolicy() {
      this.visible = false
      this.$nextTick(() => bus.emit('openPolicy'))
    },
  },
}
</script>

<style scoped>
.help-body {
  display: flex;
  flex-direction: column;
  gap: 18px;
  max-height: min(70vh, 640px);
  overflow-y: auto;
  padding-right: 4px;
  overscroll-behavior: contain;
}

.help-lead {
  margin: 0;
  color: var(--sb-muted);
  font-size: 13.5px;
  line-height: 1.75;
}

.help-steps {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.help-step {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: 13px 13px 12px;
  border: 1px solid var(--sb-line);
  border-radius: 14px;
  background: linear-gradient(180deg, #fbf7ee 0%, #fbf6ec 100%);
}

.help-step-no {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: var(--sb-navy);
  color: var(--sb-gold);
  font-family: var(--sb-mono);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.help-step-text {
  min-width: 0;
}

.help-step-text strong {
  display: block;
  margin-bottom: 4px;
  color: var(--sb-ink);
  font-size: 13.5px;
  font-weight: 700;
  line-height: 1.4;
}

.help-step-text p {
  margin: 0;
  color: var(--sb-muted);
  font-size: 12.5px;
  line-height: 1.65;
}

.help-rules,
.help-faq {
  padding: 14px 15px;
  border: 1px solid var(--sb-line);
  border-radius: 15px;
  background: #fbf7ee;
}

.help-rules {
  border-color: #eee4d3;
  background: linear-gradient(180deg, #fbf7ee 0%, #f8f1e5 100%);
}

.help-rules h3,
.help-faq h3 {
  margin: 0 0 10px;
  color: var(--sb-ink);
  font-size: 13.5px;
  font-weight: 700;
}

.help-rules ul {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.help-rules li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.help-rule-dot {
  flex-shrink: 0;
  width: 6px;
  height: 6px;
  margin-top: 6px;
  border-radius: 50%;
  background: var(--sb-gold);
  box-shadow: 0 0 0 3px rgba(201, 155, 78, 0.16);
}

.help-rules p {
  margin: 0;
  color: var(--sb-muted);
  font-size: 12.5px;
  line-height: 1.7;
}

.help-rules strong {
  color: var(--sb-ink);
  font-weight: 600;
}

.help-faq {
  display: flex;
  flex-direction: column;
  gap: 0;
  padding-top: 12px;
  padding-bottom: 4px;
}

.help-faq-item {
  border-top: 1px solid var(--sb-line);
}

.help-faq-item:first-of-type {
  border-top: 0;
}

.help-faq-item summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 0;
  color: var(--sb-ink);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
  cursor: pointer;
  list-style: none;
}

.help-faq-item summary::-webkit-details-marker {
  display: none;
}

.help-faq-arrow {
  flex-shrink: 0;
  color: var(--sb-faint);
  transition: transform 0.18s ease;
}

.help-faq-item[open] .help-faq-arrow {
  transform: rotate(180deg);
}

.help-faq-item p {
  margin: 0 0 11px;
  padding-right: 20px;
  color: var(--sb-muted);
  font-size: 12.5px;
  line-height: 1.7;
}

.help-cta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 15px 16px;
  border-radius: 16px;
  background: linear-gradient(155deg, #1b2c48 0%, #101b31 68%, #0d1729 100%);
  box-shadow: 0 16px 32px -20px rgba(16, 27, 49, 0.55);
}

.help-cta-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.help-cta-copy strong {
  color: #ffffff;
  font-size: 14px;
  font-weight: 700;
}

.help-cta-copy span {
  color: rgba(243, 236, 221, 0.72);
  font-size: 12px;
  line-height: 1.6;
}

.help-cta-btn {
  flex-shrink: 0;
  height: 42px;
  padding: 0 16px;
  border-radius: 12px;
  font-size: 13.5px;
}

.help-repo-note {
  margin: -6px 0 0;
  color: var(--sb-faint);
  font-size: 12px;
  text-align: center;
}

.help-policy-note {
  margin: 0;
  color: var(--sb-faint);
  font-size: 12px;
  line-height: 1.6;
  text-align: center;
}

.help-policy-link {
  padding: 0;
  border: 0;
  background: none;
  color: var(--sb-primary);
  font-size: inherit;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}

.help-repo-note a {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--sb-primary);
  font-weight: 600;
}

@media (max-width: 640px) {
  .help-body {
    max-height: 68vh;
    gap: 15px;
    padding-right: 0;
  }

  .help-steps {
    grid-template-columns: 1fr;
    gap: 8px;
  }

  .help-step {
    padding: 11px 12px;
  }

  .help-cta {
    align-items: stretch;
    flex-direction: column;
    gap: 11px;
    padding: 14px;
  }

  .help-cta-btn {
    width: 100%;
  }

  .help-cta-btn :deep(.app-icon) {
    color: var(--sb-gold-soft);
  }
}
</style>