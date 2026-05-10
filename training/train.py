"""
train.py
--------
Training script for the Q-Learning Hospital Bed Allocation agent.

Run from project root:
    python training/train.py

After training completes, retrain flag is no longer needed — the model
is saved to models/q_agent.pkl and loaded by the FastAPI backend.
"""

import sys
import os
import numpy as np

# Allow imports from project root
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from environment.hospital_env import HospitalBedEnv
from agent.q_agent import QAgent

# ── Try to import MLflow (optional — training works without it) ────────────
try:
    import mlflow
    import mlflow.sklearn
    MLFLOW_AVAILABLE = True
except ImportError:
    MLFLOW_AVAILABLE = False
    print("[INFO] MLflow not available — training without experiment tracking")


# ── Hyperparameters ────────────────────────────────────────────────────────
CONFIG = {
    # Environment
    "n_icu_beds": 10,
    "n_general_beds": 20,
    "max_queue": 10,
    "max_steps_per_episode": 200,

    # Training
    "n_episodes": 2000,
    "eval_every": 200,       # evaluate and print every N episodes
    "save_every": 500,

    # Agent
    "alpha": 0.15,           # higher LR for faster convergence on small table
    "gamma": 0.95,
    "epsilon_start": 1.0,
    "epsilon_min": 0.05,
    "epsilon_decay": 0.997,  # slow enough to explore well, fast enough to converge
    "optimistic_init": 2.0,  # strong optimism forces action diversity early

    # MLflow
    "experiment_name": "hospital-bed-q-learning",
    "run_name": "q_agent_v1",
}


def evaluate_agent(agent: QAgent, env: HospitalBedEnv, n_eval: int = 20) -> dict:
    """Run n_eval episodes with deterministic (greedy) agent. Return stats."""
    rewards = []
    action_counts = [0, 0, 0]   # REJECT, ICU, GENERAL

    for _ in range(n_eval):
        obs, _ = env.reset()
        ep_reward = 0.0
        done = False
        while not done:
            action = agent.select_action(obs, deterministic=True)
            action_counts[action] += 1
            obs, reward, terminated, truncated, _ = env.step(action)
            ep_reward += reward
            done = terminated or truncated
        rewards.append(ep_reward)

    total_actions = max(sum(action_counts), 1)
    return {
        "mean_reward": float(np.mean(rewards)),
        "std_reward": float(np.std(rewards)),
        "reject_pct": action_counts[0] / total_actions * 100,
        "icu_pct": action_counts[1] / total_actions * 100,
        "general_pct": action_counts[2] / total_actions * 100,
        "states_visited": len(agent.q_table),
    }


def train():
    print("=" * 60)
    print("  Hospital Bed Allocation — Q-Learning Training")
    print("=" * 60)

    # ── Environment & Agent ────────────────────────────────────────────────
    env = HospitalBedEnv(
        n_icu_beds=CONFIG["n_icu_beds"],
        n_general_beds=CONFIG["n_general_beds"],
        max_queue=CONFIG["max_queue"],
        max_steps=CONFIG["max_steps_per_episode"],
    )

    agent = QAgent(
        n_actions=env.action_space.n,
        alpha=CONFIG["alpha"],
        gamma=CONFIG["gamma"],
        epsilon=CONFIG["epsilon_start"],
        epsilon_min=CONFIG["epsilon_min"],
        epsilon_decay=CONFIG["epsilon_decay"],
        optimistic_init=CONFIG["optimistic_init"],
    )

    # ── MLflow setup ───────────────────────────────────────────────────────
    if MLFLOW_AVAILABLE:
        # Try DagsHub remote; fall back to local if not configured
        try:
            import dagshub
            dagshub.init(
                repo_name="hospital-bed-rl",
                repo_owner=os.getenv("DAGSHUB_USERNAME", ""),
                mlflow=True,
            )
        except Exception:
            pass  # local MLflow is fine for training
        mlflow.set_experiment(CONFIG["experiment_name"])
        run = mlflow.start_run(run_name=CONFIG["run_name"])
        mlflow.log_params(CONFIG)

    # ── Training loop ──────────────────────────────────────────────────────
    all_rewards = []
    best_mean_reward = float("-inf")

    for episode in range(1, CONFIG["n_episodes"] + 1):
        obs, _ = env.reset()
        ep_reward = 0.0
        done = False

        while not done:
            action = agent.select_action(obs)
            next_obs, reward, terminated, truncated, info = env.step(action)
            agent.update(obs, action, reward, next_obs, terminated or truncated)
            obs = next_obs
            ep_reward += reward
            done = terminated or truncated

        agent.decay_epsilon()
        all_rewards.append(ep_reward)
        agent.episode_rewards.append(ep_reward)

        # ── Periodic evaluation & logging ──────────────────────────────────
        if episode % CONFIG["eval_every"] == 0:
            avg_100 = float(np.mean(all_rewards[-100:]))
            eval_stats = evaluate_agent(agent, env)

            print(
                f"Episode {episode:4d}/{CONFIG['n_episodes']} | "
                f"Avg100: {avg_100:7.2f} | "
                f"Eval: {eval_stats['mean_reward']:7.2f}±{eval_stats['std_reward']:.1f} | "
                f"ε={agent.epsilon:.3f} | "
                f"States={eval_stats['states_visited']} | "
                f"ICU={eval_stats['icu_pct']:.1f}% "
                f"GEN={eval_stats['general_pct']:.1f}% "
                f"REJ={eval_stats['reject_pct']:.1f}%"
            )

            if MLFLOW_AVAILABLE:
                mlflow.log_metrics(
                    {
                        "avg_reward_100": avg_100,
                        "eval_mean_reward": eval_stats["mean_reward"],
                        "epsilon": agent.epsilon,
                        "states_visited": eval_stats["states_visited"],
                        "icu_pct": eval_stats["icu_pct"],
                        "general_pct": eval_stats["general_pct"],
                        "reject_pct": eval_stats["reject_pct"],
                    },
                    step=episode,
                )

            # Save best model
            if eval_stats["mean_reward"] > best_mean_reward:
                best_mean_reward = eval_stats["mean_reward"]
                agent.save("models/q_agent.pkl")
                print(f"  ✓ New best model saved (reward={best_mean_reward:.2f})")

        elif episode % CONFIG["save_every"] == 0:
            agent.save("models/q_agent.pkl")

    # ── Final save & report ────────────────────────────────────────────────
    agent.save("models/q_agent.pkl")
    final_eval = evaluate_agent(agent, env, n_eval=50)

    print("\n" + "=" * 60)
    print("  Training Complete")
    print(f"  Best eval reward  : {best_mean_reward:.2f}")
    print(f"  Final eval reward : {final_eval['mean_reward']:.2f}")
    print(f"  States in Q-table : {final_eval['states_visited']}")
    print(f"  Final epsilon     : {agent.epsilon:.4f}")
    print(f"  Action split      → ICU={final_eval['icu_pct']:.1f}% "
          f"GEN={final_eval['general_pct']:.1f}% "
          f"REJ={final_eval['reject_pct']:.1f}%")
    print("=" * 60)

    if MLFLOW_AVAILABLE:
        mlflow.log_metrics(
            {
                "final_eval_reward": final_eval["mean_reward"],
                "best_eval_reward": best_mean_reward,
                "final_states_visited": final_eval["states_visited"],
            }
        )
        mlflow.end_run()

    return agent


if __name__ == "__main__":
    train()
