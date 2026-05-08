import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import yaml
import numpy as np
import mlflow
import mlflow.sklearn
import dagshub

from environment.hospital_env import HospitalEnv
from agent.q_agent import QAgent

# ── Load parameters ──────────────────────────────────────────────────────────
with open("params.yaml", "r") as f:
    params = yaml.safe_load(f)

env_params   = params["environment"]
agent_params = params["agent"]
train_params = params["training"]

# ── DagsHub + MLflow setup ───────────────────────────────────────────────────
# Replace YOUR_USERNAME and YOUR_REPO_NAME with your actual DagsHub values
dagshub.init(
    repo_owner="RajathHarsha",
    repo_name="hospital-bed-rl",
    mlflow=True
)

# After dagshub.init(), MLflow automatically points to your DagsHub server.
# You can also set experiment name to organise runs in the UI.
mlflow.set_experiment("HospitalBedRL")

# ── Training loop ────────────────────────────────────────────────────────────
def train():
    env = HospitalEnv(
        icu_beds=env_params["icu_beds"],
        general_beds=env_params["general_beds"],
        max_wait=env_params["max_wait"]
    )

    agent = QAgent(
        action_size=env.action_space.n,
        learning_rate=agent_params["learning_rate"],
        gamma=agent_params["gamma"],
        epsilon=agent_params["epsilon"],
        epsilon_min=agent_params["epsilon_min"],
        epsilon_decay=agent_params["epsilon_decay"]
    )

    n_episodes   = train_params["episodes"]
    log_interval = train_params["log_interval"]
    save_path    = train_params["model_save_path"]

    episode_rewards = []

    with mlflow.start_run(run_name="q_learning_v1"):

        # Log all hyperparameters at the start of the run
        mlflow.log_params({
            "icu_beds"       : env_params["icu_beds"],
            "general_beds"   : env_params["general_beds"],
            "learning_rate"  : agent_params["learning_rate"],
            "gamma"          : agent_params["gamma"],
            "epsilon_decay"  : agent_params["epsilon_decay"],
            "episodes"       : n_episodes
        })

        for episode in range(1, n_episodes + 1):
            state, _ = env.reset()
            total_reward = 0
            done = False

            while not done:
                action = agent.choose_action(state)
                next_state, reward, terminated, truncated, info = env.step(action)
                done = terminated or truncated

                agent.update(state, action, reward, next_state, done)
                state = next_state
                total_reward += reward

            episode_rewards.append(total_reward)

            # Log metrics to MLflow every log_interval episodes
            if episode % log_interval == 0:
                avg_reward = np.mean(episode_rewards[-log_interval:])
                print(
                    f"Episode {episode}/{n_episodes} | "
                    f"Avg Reward: {avg_reward:.2f} | "
                    f"Epsilon: {agent.epsilon:.3f} | "
                    f"Q-table size: {len(agent.q_table)}"
                )

                mlflow.log_metrics({
                    "avg_reward"   : avg_reward,
                    "epsilon"      : agent.epsilon,
                    "q_table_size" : len(agent.q_table),
                    "episode"      : episode
                }, step=episode)

        # Save the trained agent
        agent.save(save_path)

        # Log the model artifact so it appears in DagsHub's MLflow UI
        mlflow.log_artifact(save_path)

        final_avg = np.mean(episode_rewards[-100:])
        mlflow.log_metric("final_avg_reward_100ep", final_avg)
        print(f"\nTraining complete. Final avg reward (last 100 ep): {final_avg:.2f}")

if __name__ == "__main__":
    train()
    