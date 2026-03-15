// @ts-check
import { test, expect } from '@playwright/test';

// 测试配置
const BASE_URL = 'http://<internal-host>:8080';
const VALID_USERNAME = 'admin';
const VALID_PASSWORD = 'admin';

test.describe('用户登录测试用例集', () => {
  
  // 每个测试前导航到登录页面
  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');
  });

  test.describe('正常登录场景', () => {
    
    test('使用正确的用户名和密码登录成功', async ({ page }) => {
      // 填写用户名
      const usernameInput = page.locator('input[type="text"]').first();
      await expect(usernameInput).toBeVisible();
      await usernameInput.fill(VALID_USERNAME);

      // 填写密码
      const passwordInput = page.locator('input[type="password"]').first();
      await expect(passwordInput).toBeVisible();
      await passwordInput.fill(VALID_PASSWORD);

      // 点击登录按钮
      const loginButton = page.locator('button[type="submit"]').first();
      await expect(loginButton).toBeVisible();
      await loginButton.click();

      // 等待登录完成并跳转到首页
      await page.waitForLoadState('networkidle');
      
      // 验证登录成功 - 检查是否不再显示登录表单
      const loginForm = page.locator('form');
      await expect(loginForm).not.toBeVisible();
      
      // 验证页面 URL 已改变（不再是登录页）
      await expect(page).not.toHaveURL(/.*login.*/);
    });

    test('登录成功后检查本地存储中的 token', async ({ page }) => {
      // 填写用户名和密码
      await page.locator('input[type="text"]').first().fill(VALID_USERNAME);
      await page.locator('input[type="password"]').first().fill(VALID_PASSWORD);
      
      // 点击登录
      await page.locator('button[type="submit"]').first().click();
      
      // 等待登录完成
      await page.waitForLoadState('networkidle');
      
      // 验证 localStorage 中存储了 jwt-token
      const token = await page.evaluate(() => localStorage.getItem('jwt-token'));
      expect(token).toBeTruthy();
      expect(token).not.toBe('');
    });
  });

  test.describe('错误登录场景', () => {
    
    test('使用错误的密码登录失败', async ({ page }) => {
      // 填写正确的用户名
      await page.locator('input[type="text"]').first().fill(VALID_USERNAME);
      
      // 填写错误的密码
      await page.locator('input[type="password"]').first().fill('wrongpassword');
      
      // 点击登录按钮
      await page.locator('button[type="submit"]').first().click();
      
      // 等待响应
      await page.waitForTimeout(1000);
      
      // 验证仍然停留在登录页面
      const loginForm = page.locator('form');
      await expect(loginForm).toBeVisible();
      
      // 验证 localStorage 中没有 token
      const token = await page.evaluate(() => localStorage.getItem('jwt-token'));
      expect(token).toBeNull();
    });

    test('使用不存在的用户名登录失败', async ({ page }) => {
      // 填写不存在的用户名
      await page.locator('input[type="text"]').first().fill('nonexistentuser');
      
      // 填写密码
      await page.locator('input[type="password"]').first().fill('somepassword');
      
      // 点击登录按钮
      await page.locator('button[type="submit"]').first().click();
      
      // 等待响应
      await page.waitForTimeout(1000);
      
      // 验证仍然停留在登录页面
      const loginForm = page.locator('form');
      await expect(loginForm).toBeVisible();
    });

    test('用户名和密码都错误时登录失败', async ({ page }) => {
      // 填写错误的用户名和密码
      await page.locator('input[type="text"]').first().fill('wronguser');
      await page.locator('input[type="password"]').first().fill('wrongpass');
      
      // 点击登录按钮
      await page.locator('button[type="submit"]').first().click();
      
      // 等待响应
      await page.waitForTimeout(1000);
      
      // 验证仍然停留在登录页面
      const loginForm = page.locator('form');
      await expect(loginForm).toBeVisible();
    });
  });

  test.describe('表单验证场景', () => {
    
    test('用户名为空时显示验证错误', async ({ page }) => {
      // 不填写用户名，只填写密码
      await page.locator('input[type="password"]').first().fill(VALID_PASSWORD);
      
      // 点击登录按钮
      await page.locator('button[type="submit"]').first().click();
      
      // 验证仍然停留在登录页面（表单验证阻止提交）
      const loginForm = page.locator('form');
      await expect(loginForm).toBeVisible();
    });

    test('密码为空时显示验证错误', async ({ page }) => {
      // 只填写用户名，不填写密码
      await page.locator('input[type="text"]').first().fill(VALID_USERNAME);
      
      // 点击登录按钮
      await page.locator('button[type="submit"]').first().click();
      
      // 验证仍然停留在登录页面（表单验证阻止提交）
      const loginForm = page.locator('form');
      await expect(loginForm).toBeVisible();
    });

    test('用户名和密码都为空时显示验证错误', async ({ page }) => {
      // 直接点击登录按钮，不填写任何内容
      await page.locator('button[type="submit"]').first().click();
      
      // 验证仍然停留在登录页面
      const loginForm = page.locator('form');
      await expect(loginForm).toBeVisible();
    });

    test('用户名长度少于5个字符时显示验证错误', async ({ page }) => {
      // 填写短用户名
      await page.locator('input[type="text"]').first().fill('abc');
      await page.locator('input[type="password"]').first().fill(VALID_PASSWORD);
      
      // 点击登录按钮
      await page.locator('button[type="submit"]').first().click();
      
      // 验证仍然停留在登录页面（长度验证阻止提交）
      const loginForm = page.locator('form');
      await expect(loginForm).toBeVisible();
    });

    test('密码长度少于5个字符时显示验证错误', async ({ page }) => {
      // 填写有效用户名但短密码
      await page.locator('input[type="text"]').first().fill(VALID_USERNAME);
      await page.locator('input[type="password"]').first().fill('123');
      
      // 点击登录按钮
      await page.locator('button[type="submit"]').first().click();
      
      // 验证仍然停留在登录页面（长度验证阻止提交）
      const loginForm = page.locator('form');
      await expect(loginForm).toBeVisible();
    });
  });

  test.describe('UI 交互场景', () => {
    
    test('登录页面元素正确显示', async ({ page }) => {
      // 验证用户名输入框存在
      const usernameInput = page.locator('input[type="text"]').first();
      await expect(usernameInput).toBeVisible();
      
      // 验证密码输入框存在
      const passwordInput = page.locator('input[type="password"]').first();
      await expect(passwordInput).toBeVisible();
      
      // 验证登录按钮存在
      const loginButton = page.locator('button[type="submit"]').first();
      await expect(loginButton).toBeVisible();
      await expect(loginButton).toHaveText('登录');
    });

    test('密码输入框类型为 password（隐藏输入）', async ({ page }) => {
      const passwordInput = page.locator('input[type="password"]').first();
      await expect(passwordInput).toHaveAttribute('type', 'password');
    });

    test('输入框可以正确输入内容', async ({ page }) => {
      const usernameInput = page.locator('input[type="text"]').first();
      const passwordInput = page.locator('input[type="password"]').first();
      
      // 测试输入
      await usernameInput.fill('testuser');
      await passwordInput.fill('testpass');
      
      // 验证输入值
      await expect(usernameInput).toHaveValue('testuser');
      await expect(passwordInput).toHaveValue('testpass');
    });
  });

  test.describe('安全性场景', () => {
    
    test('登录失败后不泄露敏感信息', async ({ page }) => {
      // 使用错误凭据登录
      await page.locator('input[type="text"]').first().fill('admin');
      await page.locator('input[type="password"]').first().fill('wrongpass');
      await page.locator('button[type="submit"]').first().click();
      
      // 等待响应
      await page.waitForTimeout(1000);
      
      // 验证页面源代码中不包含敏感信息
      const pageContent = await page.content();
      expect(pageContent).not.toContain('jwt-token');
      // expect(pageContent).not.toContain('password');
    });

    test('多次登录失败后仍然保持登录表单可用', async ({ page }) => {
      // 连续多次尝试错误登录
      for (let i = 0; i < 3; i++) {
        await page.locator('input[type="text"]').first().fill('admin');
        await page.locator('input[type="password"]').first().fill(`wrongpass${i}`);
        await page.locator('button[type="submit"]').first().click();
        await page.waitForTimeout(500);
        
        // 清空输入框准备下一次尝试
        await page.locator('input[type="text"]').first().fill('');
        await page.locator('input[type="password"]').first().fill('');
      }
      
      // 验证登录表单仍然可用
      const loginForm = page.locator('form');
      await expect(loginForm).toBeVisible();
      
      const loginButton = page.locator('button[type="submit"]').first();
      await expect(loginButton).toBeEnabled();
    });
  });

  test.describe('会话管理场景', () => {
    
    test('登录成功后刷新页面保持登录状态', async ({ page }) => {
      // 先登录
      await page.locator('input[type="text"]').first().fill(VALID_USERNAME);
      await page.locator('input[type="password"]').first().fill(VALID_PASSWORD);
      await page.locator('button[type="submit"]').first().click();
      await page.waitForLoadState('networkidle');
      
      // 刷新页面
      await page.reload();
      await page.waitForLoadState('networkidle');
      
      // 验证 localStorage 中仍有 token
      const token = await page.evaluate(() => localStorage.getItem('jwt-token'));
      expect(token).toBeTruthy();
    });

    test('清除 token 后需要重新登录', async ({ page }) => {
      // 先登录
      await page.locator('input[type="text"]').first().fill(VALID_USERNAME);
      await page.locator('input[type="password"]').first().fill(VALID_PASSWORD);
      await page.locator('button[type="submit"]').first().click();
      await page.waitForLoadState('networkidle');
      
      // 清除 localStorage
      await page.evaluate(() => localStorage.clear());
      
      // 刷新页面
      await page.reload();
      await page.waitForLoadState('networkidle');
      
      // 验证显示登录表单（需要重新登录）
      const loginForm = page.locator('form');
      await expect(loginForm).toBeVisible();
    });
  });
});
